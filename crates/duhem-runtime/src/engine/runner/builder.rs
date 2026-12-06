//! [`Engine`] configuration surface — the `with_*` builders, split
//! out of `runner.rs` so the run loop stays within the per-file prod
//! budget (`xtask check-file-budget`). Child module of `runner`, so
//! it keeps direct access to `Engine`'s private fields.

use super::*;

impl Engine {
    /// Skip every non-verdict score step in this run.
    pub fn with_no_scores(mut self, no_scores: bool) -> Self {
        self.no_scores = no_scores;
        self
    }

    /// Attach the registry populated alongside CLI input resolution
    /// (spec #346). It is applied before the evidence run header is
    /// opened and shared with the post-commit live-progress stream.
    pub fn with_secret_registry(mut self, secrets: duhem_evidence::SecretRegistry) -> Self {
        self.secrets = secrets;
        self
    }

    /// Subscribe a live progress sink (#299): the run's evidence
    /// events are teed to `tx` post-commit, in order. Observational
    /// only — a dropped receiver never affects the run.
    pub fn with_progress(
        mut self,
        tx: tokio::sync::mpsc::UnboundedSender<duhem_evidence::Event>,
    ) -> Self {
        self.progress = Some(tx);
        self
    }

    /// Apply a manifest's `defaults:` block (spec #66): the per-step
    /// `timeout:` fallback (`timeout`), the `ui/wait` ceiling (`max_wait`),
    /// the inconclusive policy, and the retry posture. `defaults.profile` is not consumed here (its
    /// `profiles:` lookup is out of scope). Absent sub-keys leave
    /// today's behavior in place.
    pub fn with_defaults(mut self, defaults: &duhem_schema::ManifestDefaults) -> Self {
        self.default_timeout = defaults.timeout.map(Duration::from);
        self.max_wait = defaults
            .max_wait
            .map(Duration::from)
            .unwrap_or(Duration::from_secs(60));
        self.retry = defaults.retry;
        self.inconclusive_policy = match defaults.inconclusive_policy {
            Some(duhem_schema::InconclusivePolicy::Block) | None => InconclusivePolicy::Block,
            Some(duhem_schema::InconclusivePolicy::Warn) => InconclusivePolicy::Warn,
            Some(duhem_schema::InconclusivePolicy::Pass) => InconclusivePolicy::Pass,
        };
        self
    }

    /// Attach the evidence store this engine writes runs into. The
    /// CLI resolves the store (default project DB or `--db` override)
    /// and threads it here; without one, the engine lazily opens the
    /// working copy's default store on first run.
    pub fn with_store(mut self, store: Arc<dyn Store>) -> Self {
        self.store = Some(store);
        self
    }

    /// Attach a pre-launched [`RunBrowser`]. The engine doesn't
    /// launch one on its own — the caller controls when the
    /// (heavyweight) Playwright process is started.
    pub fn with_browser(mut self, browser: RunBrowser) -> Self {
        self.browser = Some(browser);
        self
    }

    /// Record the effective viewport alongside the run evidence header.
    /// JSON null is the deliberate headed/window-tracked mode.
    pub fn with_viewport(mut self, viewport: serde_json::Value) -> Self {
        self.viewport = Some(viewport);
        self
    }

    /// Set the failure-evidence capture posture (spec #202). Default
    /// is [`CapturePolicy::OnFailure`].
    pub fn with_capture(mut self, capture: CapturePolicy) -> Self {
        self.capture = capture;
        self
    }

    /// Record the source path / identifier of the Verification
    /// Definition for evidence. The CLI threads the file path here;
    /// programmatic callers can pass any stable identifier.
    pub fn with_definition_path(mut self, path: impl Into<String>) -> Self {
        self.definition_path = Some(path.into());
        self
    }

    /// Record a Verification Definition YAML snapshot on `run_started`,
    /// making the run self-describing (spec #302). The CLI threads the
    /// composed definition here; `None` records nothing.
    pub fn with_definition_source(mut self, source: impl Into<String>) -> Self {
        self.definition_source = Some(source.into());
        self
    }

    /// Preserve the source identity of the composed definition before selection.
    pub fn with_definition_provenance(
        mut self,
        provenance: duhem_schema::DefinitionProvenance,
    ) -> Self {
        self.definition_provenance = Some(provenance);
        self
    }

    /// Attach a [`CheckFilter`]. With a filter set, checks for which
    /// `matches(criterion_id, check_id)` returns `false` are skipped
    /// entirely — no events, no verdict slot. Spec on issue #23.
    pub fn with_filter(mut self, filter: impl CheckFilter + 'static) -> Self {
        self.filter = Some(Box::new(filter));
        self
    }

    /// Record the distributed plan with the declared claim scope.
    pub fn with_distributed_plan(mut self, plan: duhem_summary::DistributedRun) -> Self {
        self.distributed = plan;
        self
    }

    /// Whether this run executes the definition's native commands.
    pub fn with_native_execution(mut self, enabled: bool) -> Self {
        self.run_native = enabled;
        self
    }

    pub fn with_native_only_vacuous_body(mut self, enabled: bool) -> Self {
        self.native_only_vacuous_body = enabled;
        self
    }

    pub fn with_excluded_native_runs(mut self, ids: Vec<String>) -> Self {
        self.excluded_native_runs = ids;
        self
    }

    /// Retain CLI selection provenance without changing the filter's judgment.
    pub fn with_claim_provenance(
        mut self,
        patterns: Vec<String>,
        manifest: Option<duhem_summary::ManifestSelection>,
    ) -> Self {
        self.filter_patterns = patterns;
        self.manifest_selection = manifest;
        self
    }

    /// Seed the runtime's entropy source so `$runtime.uuid()` is
    /// derived deterministically from `seed`. Two runs with the same
    /// seed see identical uuid output (spec on issue #33).
    pub fn with_seed(mut self, seed: u64) -> Self {
        self.seed = Some(seed);
        self
    }

    /// Pin the run id instead of minting a fresh ULID (#189). For
    /// fixtures and tests that need deterministic run URLs; colliding
    /// with an existing run fails at `begin_run`.
    pub fn with_run_id(mut self, run_id: impl Into<String>) -> Self {
        self.run_id = Some(run_id.into());
        self
    }

    /// Attach scoping + provenance to recorded runs (#190): the
    /// project hint and `verifier_repo@sha VERIFIES target_repo@sha`.
    /// The identity-resolution ladder that computes these is #191's;
    /// this only records what the caller resolved.
    pub fn with_scope(mut self, scope: RunScope) -> Self {
        self.scope = scope;
        self
    }

    /// Record this run as a child of another run (#348).
    pub fn with_lineage(mut self, lineage: RunLineage) -> Self {
        self.lineage = lineage;
        self
    }

    /// Store location inherited by nested `duhem run` subprocesses.
    /// The CLI always supplies the path it opened; programmatic engines
    /// that open their default store fill it lazily.
    pub fn with_child_store_path(mut self, path: impl Into<PathBuf>) -> Self {
        self.child_store_path = Some(path.into());
        self
    }

    /// Skip `provision.up:` + readiness probing. Used by the CLI's
    /// `--no-env-up` flag; useful when the operator brought the SUT
    /// up out-of-band. Teardown still runs unless [`Engine::keep_env`]
    /// is also set — that combination is the "do absolutely no
    /// lifecycle plumbing" debug shape.
    pub fn skip_env_up(mut self, skip: bool) -> Self {
        self.skip_env_up = skip;
        self
    }

    /// Skip leaf `teardown:` and `provision.down:`. Used by the CLI's
    /// `--keep-env` flag to leave the world as the run left it.
    pub fn keep_env(mut self, keep: bool) -> Self {
        self.keep_env = keep;
        self
    }

    /// Skip only leaf `provision.down:` because a manifest owns the
    /// stack. Leaf action teardown remains independent and still runs.
    pub fn skip_env_down(mut self, skip: bool) -> Self {
        self.skip_env_down = skip;
        self
    }

    /// Seed the `$env.<key>` whitelist for this run (spec #68). The CLI
    /// passes the selected named profile's string-valued keys here;
    /// `$env.<key>` resolves against this map. Empty by default, so
    /// runs without a selected profile keep today's behavior (no
    /// `$env` access).
    pub fn with_env(mut self, env: BTreeMap<String, String>) -> Self {
        self.env = env;
        self
    }

    /// Declare the leaf's `inherit: true` input names (spec #135). When a
    /// referenced `$inputs.<name>` for one of these names resolves to
    /// nothing, the run fails with a loud, specific error naming it as
    /// inherited and pointing at the suite / `--inputs` remedy, instead
    /// of a generic deep failure. The CLI derives these from `def.inputs`.
    pub fn with_inherited(mut self, names: impl IntoIterator<Item = String>) -> Self {
        self.inherited = names.into_iter().collect();
        self
    }

    pub(crate) fn child_process_env(&self, run_id: &str) -> BTreeMap<String, String> {
        crate::engine::lineage::child_process_env(run_id, self.child_store_path.as_deref())
    }
}

impl Default for Engine {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn manifest_with_max_wait(raw: &str) -> duhem_schema::RootManifest {
        duhem_schema::RootManifest::from_yaml_str(&format!(
            "manifest_version: 1\ndefaults:\n  max_wait: {raw}\nverifications: []\n"
        ))
        .unwrap()
    }

    #[test]
    fn manifest_max_wait_raises_and_lowers_engine_ceiling() {
        let raised = manifest_with_max_wait("5m");
        let engine = Engine::new().with_defaults(raised.defaults.as_ref().unwrap());
        assert_eq!(engine.max_wait, Duration::from_secs(300));

        let lowered = manifest_with_max_wait("5s");
        let engine = Engine::new().with_defaults(lowered.defaults.as_ref().unwrap());
        assert_eq!(engine.max_wait, Duration::from_secs(5));

        assert_eq!(Engine::new().max_wait, Duration::from_secs(60));
    }
}
