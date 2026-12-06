//! Real browser coverage for the worked bottom-bar VD and scoped cleanup.
use std::{collections::BTreeMap, sync::Arc};

use axum::{Router, extract::Path, response::Html, routing::get};
use duhem_actions::browser::BrowserEngine;
use duhem_actions::{Action, ActionCtx, MeasureSafeArea, RunBrowser};
use duhem_evidence::{EventPayload, SqliteStore, Store};
use duhem_judge::VerdictState;
use duhem_runtime::Engine;
use duhem_schema::{VerificationDefinition, Viewport};
use serde_json::json;
use tokio::{net::TcpListener, task::JoinHandle};

const EXAMPLE: &str = include_str!("../../../verifications/safe-area-example/duhem.yml");
const FIXTURE: &str = include_str!("../../../verifications/safe-area-example/index.html");

async fn fixture(Path(variant): Path<String>) -> Html<String> {
    let css = match variant.as_str() {
        "too-low" => "[data-testid=bar] { padding-bottom: calc(var(--app-bottom-inset) - 4px); }",
        "too-high" => "[data-testid=bar] { padding-bottom: calc(var(--app-bottom-inset) + 12px); }",
        "displaced" => "[data-testid=bar] { bottom: 10px; }",
        "ignored-hook" => "[data-testid=bar] { padding-bottom: 4px; }",
        _ => "",
    };
    let page = match variant.as_str() {
        "inline" | "cleanup-failure" => FIXTURE.replace(
            "<html lang=\"en\">",
            "<html lang=\"en\" style=\"--app-bottom-inset: 11px !important;\">",
        ),
        _ => FIXTURE.to_owned(),
    };
    let script = if variant == "cleanup-failure" {
        r#"<script>
            const setProperty = CSSStyleDeclaration.prototype.setProperty;
            CSSStyleDeclaration.prototype.setProperty = function(name, value, priority) {
                if (this === document.documentElement.style && name === '--app-bottom-inset' && value.trim() === '11px') {
                    throw new Error('forced restoration failure');
                }
                return setProperty.call(this, name, value, priority);
            };
        </script>"#
    } else {
        ""
    };
    Html(format!("{page}<style>{css}</style>{script}"))
}

async fn serve() -> (String, JoinHandle<()>) {
    let app = Router::new().route("/{variant}", get(fixture));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let url = format!("http://{}", listener.local_addr().unwrap());
    let server = tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });
    (url, server)
}

#[tokio::test]
#[ignore = "requires pinned Chromium and WebKit"]
async fn worked_vd_checks_both_themes_and_rejects_independent_layout_controls() {
    let (url, server) = serve().await;
    let def = VerificationDefinition::from_yaml_str(EXAMPLE).unwrap();
    let browser =
        RunBrowser::launch_configured(BrowserEngine::Webkit, Some("iPhone 13"), false, None, None)
            .await
            .unwrap();
    let tmp = tempfile::tempdir().unwrap();
    let store = Arc::new(SqliteStore::open(tmp.path().join("runs.db")).await.unwrap());
    let mut engine = Engine::new()
        .with_browser(browser)
        .with_store(store.clone());

    for (route, inset, gap, content, theme, failing_output) in [
        ("control", 0, 4, 8, "light", None),
        ("control", 0, 4, 8, "dark", None),
        ("control", 34, 38, 42, "light", None),
        ("control", 34, 38, 42, "dark", None),
        (
            "too-low",
            34,
            38,
            42,
            "dark",
            Some("samples.control.bottom_clearance"),
        ),
        (
            "too-high",
            34,
            38,
            42,
            "dark",
            Some("samples.control.bottom_clearance"),
        ),
        (
            "displaced",
            34,
            38,
            42,
            "dark",
            Some("samples.bar.bottom_clearance"),
        ),
        (
            "ignored-hook",
            34,
            38,
            42,
            "dark",
            Some("samples.padding.value"),
        ),
    ] {
        let outcome = engine
            .run_with_metadata(
                &def,
                BTreeMap::from([
                    ("url".into(), json!(format!("{url}/{route}"))),
                    ("inset".into(), json!(inset)),
                    ("control_gap".into(), json!(gap)),
                    ("content_gap".into(), json!(content)),
                    ("theme".into(), json!(theme)),
                ]),
            )
            .await
            .unwrap();
        if let Some(output) = failing_output {
            assert_eq!(
                outcome.verdict.state,
                VerdictState::Fail,
                "{route}: {outcome:?}"
            );
            assert!(
                outcome
                    .failures
                    .iter()
                    .flat_map(|f| &f.assertions)
                    .any(|assertion| assertion.expr.contains(output)
                        && assertion.state == VerdictState::Fail),
                "{route}: {:?}",
                outcome.failures
            );
        } else {
            assert_eq!(
                outcome.verdict.state,
                VerdictState::Pass,
                "{route}: {outcome:?}"
            );
            let events = store
                .run_events_of_kind(&outcome.run_id, "run_started")
                .await
                .unwrap();
            let settings = events
                .into_iter()
                .find_map(|event| match event.payload {
                    EventPayload::RunStarted { browser, .. } => browser,
                    _ => None,
                })
                .unwrap();
            assert_eq!(settings["engine"], json!("webkit"));
            assert_eq!(settings["device"], json!("iPhone 13"));
            assert_eq!(settings["viewport"]["width"], json!(390));
            assert_eq!(settings["is_mobile"], json!(true));
            assert_eq!(settings["has_touch"], json!(true));
            assert!(!settings["version"].as_str().unwrap().is_empty());
        }
    }
    server.abort();
}

#[tokio::test]
#[ignore = "requires pinned Chromium and WebKit"]
async fn invalid_observations_restore_css_and_leave_new_contexts_clean() {
    let (url, server) = serve().await;
    for (kind, device, touch) in [
        (BrowserEngine::Chromium, None, false),
        (BrowserEngine::Webkit, Some("iPhone 13"), true),
    ] {
        let browser = RunBrowser::launch_configured(
            kind,
            device,
            false,
            None,
            Some(Viewport {
                width: 412,
                height: 800,
            }),
        )
        .await
        .unwrap();
        let check = browser.open_check().await.unwrap();
        check
            .page
            .goto(&format!("{url}/inline"), 5_000.0)
            .await
            .unwrap();
        let ctx = ActionCtx {
            page: Some(&check.page),
            step_index: 0,
            step_boundaries: &BTreeMap::new(),
            session: None,
        };
        let native = MeasureSafeArea
            .invoke(&ctx, &serde_yml::Value::Null)
            .await
            .unwrap();
        assert_eq!(native.outputs["browser"]["engine"], json!(kind.as_str()));
        assert_eq!(native.outputs["browser"]["has_touch"], json!(touch));
        assert_eq!(native.outputs["browser"]["coarse_pointer"], json!(touch));
        assert_eq!(native.outputs["layout_viewport"]["width"], json!(412));
        assert_eq!(native.outputs["native"]["supported"], json!(true));
        let read_inline = || check.page.extract("css=:root", "attribute", Some("style"));
        let before = read_inline().await.unwrap();
        let with_override = |selector: &str, property: &str, samples: &str| {
            serde_yml::from_str(&format!(
                "override: {{ scope: {{ css: '{selector}' }}, property: '{property}', px: 34 }}\n{samples}",
            )).unwrap()
        };
        for (with, error) in [
            (
                with_override("#missing", "--app-bottom-inset", ""),
                "override scope matched 0",
            ),
            (
                with_override("*", "--app-bottom-inset", ""),
                "override scope matched",
            ),
            (
                with_override(":root", "--unknown", ""),
                "no existing custom-property hook",
            ),
            (
                with_override(":root", "--x;color:red", ""),
                "CSS custom property name",
            ),
            (
                with_override(
                    ":root",
                    "--app-bottom-inset",
                    "samples: { bad: { locator: { css: '*' }, field: rect } }",
                ),
                "sample bad matched",
            ),
            (
                with_override(
                    ":root",
                    "--app-bottom-inset",
                    "samples: { bad: { locator: { css: '#missing' }, field: rect } }",
                ),
                "sample bad matched 0",
            ),
        ] {
            let observed = MeasureSafeArea
                .invoke(&ctx, &with)
                .await
                .unwrap_err()
                .to_string();
            assert!(observed.contains(error), "{observed}");
            assert_eq!(read_inline().await.unwrap(), before);
        }
        let subsequent = MeasureSafeArea
            .invoke(&ctx, &serde_yml::Value::Null)
            .await
            .unwrap();
        assert_eq!(subsequent.outputs["native"], native.outputs["native"]);
        check.close(false, 0).await.unwrap();

        let sibling = browser.open_check().await.unwrap();
        sibling
            .page
            .goto(&format!("{url}/inline"), 5_000.0)
            .await
            .unwrap();
        assert_eq!(
            sibling
                .page
                .extract("css=:root", "attribute", Some("style"))
                .await
                .unwrap(),
            before
        );
        sibling.close(false, 0).await.unwrap();

        let suspect = browser.open_check().await.unwrap();
        suspect
            .page
            .goto(&format!("{url}/cleanup-failure"), 5_000.0)
            .await
            .unwrap();
        let ctx = ActionCtx {
            page: Some(&suspect.page),
            step_index: 0,
            step_boundaries: &BTreeMap::new(),
            session: None,
        };
        let with = with_override(":root", "--app-bottom-inset", "");
        let error = MeasureSafeArea
            .invoke(&ctx, &with)
            .await
            .unwrap_err()
            .to_string();
        assert!(error.contains("cleanup failed"), "{error}");
        assert!(
            suspect
                .page
                .url()
                .await
                .unwrap_err()
                .to_string()
                .contains("unknown pageId")
        );
        suspect.close(false, 0).await.unwrap();
    }
    server.abort();
}

#[tokio::test]
#[ignore = "requires pinned Playwright sidecar"]
async fn validates_devices_before_launching() {
    for (kind, device, headed, error) in [
        (
            BrowserEngine::Webkit,
            "unknown",
            false,
            "unknown Playwright device",
        ),
        (
            BrowserEngine::Chromium,
            "iPhone 13",
            false,
            "requires webkit",
        ),
        (BrowserEngine::Webkit, "iPhone 13", true, "require headless"),
    ] {
        let failure = RunBrowser::launch_configured(kind, Some(device), headed, None, None)
            .await
            .err()
            .expect("expected launch failure")
            .to_string();
        assert!(failure.contains(error), "{failure}");
    }
}
