//! Engine selection, sidecar launch, and provisioning diagnostics.
use std::process::Stdio;
use std::str::FromStr;

use super::*;
use crate::browser_provision::{
    auto_install_disabled, is_missing_browser_error, provision_browser,
};

#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub enum BrowserEngine {
    #[default]
    Chromium,
    Webkit,
}

impl BrowserEngine {
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Chromium => "chromium",
            Self::Webkit => "webkit",
        }
    }
}

impl FromStr for BrowserEngine {
    type Err = String;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value {
            "chromium" => Ok(Self::Chromium),
            "webkit" => Ok(Self::Webkit),
            _ => Err("expected chromium or webkit".into()),
        }
    }
}

/// Recognize the Playwright "browser binary missing" / sidecar-deps
/// failure modes and emit an actionable hint. Other errors pass
/// through verbatim.
pub(super) fn humanize_launch_error(raw: &str) -> String {
    let lower = raw.to_lowercase();
    if lower.contains("executable doesn't exist")
        || lower.contains("install missing dependencies")
        || lower.contains("browsertype.launch")
        || lower.contains("looks like playwright")
    {
        format!(
            "chromium binary not installed, and no existing browser was found to fall back to. Run `duhem browser install` once (it installs Chromium), or set `DUHEM_BROWSER_EXECUTABLE=/path/to/chrome` to use a browser already on this machine, and retry. (driver said: {raw})"
        )
    } else if lower.contains("sidecar exited before responding")
        || lower.contains("cannot find package 'playwright'")
        || lower.contains("err_module_not_found")
    {
        format!(
            "the Playwright sidecar's dependencies are not installed. Run `duhem browser install` once and retry. (node said: {raw})"
        )
    } else {
        raw.to_string()
    }
}

/// Humanize a Playwright [`ActionError`], passing other variants through
/// unchanged — used on the post-auto-provision retry (#295).
fn humanize_action_error(e: ActionError, engine: BrowserEngine) -> ActionError {
    match e {
        ActionError::Playwright(raw) if engine == BrowserEngine::Webkit => {
            ActionError::Playwright(if is_missing_browser_error(&raw) {
                format!("WebKit: {raw}. Run `duhem browser install --engine webkit --with-deps`.")
            } else {
                raw
            })
        }
        ActionError::Playwright(raw) => ActionError::Playwright(humanize_launch_error(&raw)),
        other => other,
    }
}

impl RunBrowser {
    /// Spawn the sidecar and launch chromium. `headed = false` (the
    /// default) runs headless. Fails fast on missing Node, missing
    /// sidecar, or missing browser binary, each with a clear hint.
    ///
    /// When the launch fails because no Chromium is installed (and the
    /// sidecar's discovery fallback found none), `duhem run` provisions
    /// one once and retries — unless `DUHEM_NO_BROWSER_INSTALL` opts out,
    /// in which case the actionable error stands (#295).
    pub async fn launch(headed: bool) -> Result<Self, ActionError> {
        Self::launch_with_slow_mo(headed, None).await
    }

    /// Launch Chromium with an optional operational delay between
    /// Playwright operations. The delay changes execution presentation,
    /// never a check's authored timeout or verdict semantics.
    pub async fn launch_with_slow_mo(
        headed: bool,
        slow_mo_ms: Option<u64>,
    ) -> Result<Self, ActionError> {
        Self::launch_with_viewport(headed, slow_mo_ms, duhem_schema::Viewport::default()).await
    }

    /// Launch with the declared headless viewport. Headed runs ignore
    /// the dimensions and track the real maximized window.
    pub async fn launch_with_viewport(
        headed: bool,
        slow_mo_ms: Option<u64>,
        viewport: duhem_schema::Viewport,
    ) -> Result<Self, ActionError> {
        Self::launch_configured(
            BrowserEngine::Chromium,
            None,
            headed,
            slow_mo_ms,
            Some(viewport),
        )
        .await
    }

    pub async fn launch_configured(
        engine: BrowserEngine,
        device: Option<&str>,
        headed: bool,
        slow_mo_ms: Option<u64>,
        viewport: Option<duhem_schema::Viewport>,
    ) -> Result<Self, ActionError> {
        if headed && (device.is_some() || engine == BrowserEngine::Webkit) {
            return Err(ActionError::Playwright(
                "WebKit and browser devices require headless mode (unset DUHEM_HEADED)".into(),
            ));
        }
        let launch = || Self::launch_once(engine, device, headed, slow_mo_ms, viewport);
        match launch().await {
            Ok(browser) => Ok(browser),
            Err(ActionError::Playwright(raw)) => {
                if is_missing_browser_error(&raw) && !auto_install_disabled() {
                    match provision_browser(engine).await {
                        Ok(()) => launch()
                            .await
                            .map_err(|error| humanize_action_error(error, engine)),
                        Err(why) => Err(ActionError::Playwright(format!(
                            "{}\n(auto-install was attempted and failed: {why})",
                            humanize_action_error(ActionError::Playwright(raw), engine)
                        ))),
                    }
                } else {
                    Err(humanize_action_error(ActionError::Playwright(raw), engine))
                }
            }
            Err(other) => Err(other),
        }
    }

    /// One spawn+launch attempt. Returns the *raw* launch error so the
    /// caller can humanize it or decide to auto-provision (#295).
    async fn launch_once(
        engine: BrowserEngine,
        device: Option<&str>,
        headed: bool,
        slow_mo_ms: Option<u64>,
        viewport: Option<duhem_schema::Viewport>,
    ) -> Result<Self, ActionError> {
        let node = node_command();
        check_node_version(&node).await?;

        let dir = sidecar_dir();
        let index = dir.join("index.mjs");
        if !index.exists() {
            return Err(ActionError::Playwright(format!(
                "Playwright sidecar not found at {} — run `duhem browser install` (or set DUHEM_SIDECAR_DIR to override)",
                index.display()
            )));
        }

        let mut child = Command::new(&node)
            .kill_on_drop(true)
            .arg(&index)
            .current_dir(&dir)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::inherit())
            .spawn()
            .map_err(|e| {
                ActionError::Playwright(format!("failed to spawn node sidecar (`{node}`): {e}"))
            })?;

        let stdin = child
            .stdin
            .take()
            .ok_or_else(|| ActionError::Playwright("sidecar stdin unavailable".into()))?;
        let stdout = child
            .stdout
            .take()
            .ok_or_else(|| ActionError::Playwright("sidecar stdout unavailable".into()))?;
        let conn = Arc::new(Conn {
            inner: Mutex::new(ConnInner {
                stdin,
                stdout: BufReader::new(stdout).lines(),
                next_id: 1,
            }),
        });

        let mut options = json!({
            "headless": !headed, "slowMo": slow_mo_ms, "engine": engine.as_str(), "device": device,
        });
        if headed {
            options["viewport"] = Value::Null;
        } else if device.is_none() || viewport.is_some() {
            let viewport = viewport.unwrap_or_default();
            options["viewport"] = json!({ "width": viewport.width, "height": viewport.height });
        }
        let settings = conn
            .request("launch", options)
            .await
            .map_err(|e| ActionError::Playwright(e.to_string()))?;

        Ok(Self {
            child,
            conn,
            record_video: false,
            settings,
        })
    }
}
