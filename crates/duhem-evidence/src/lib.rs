//! The evidence store: append-only run records for verification
//! evidence, persisted in a database (#189 — the store is the single
//! source of truth; per-run JSONL files are retired).
//!
//! Every action invocation, every assertion outcome, every artifact
//! the runtime touches gets recorded here so a verdict can be
//! independently reconstructed from the event stream alone — the
//! reproducibility floor under `docs/duhem-spec.md` §11.2's
//! mechanical-judgment commitment.
//!
//! Invariants (enforced by the store, not by convention):
//!
//! - The runtime writes local evidence; explicit dashboard ingest can
//!   replicate bundles after replay validation. The judge stays a pure
//!   evaluator, and dashboard reader routes use a read-only handle.
//! - Rows are **insert-only**; a run is sealed once its verdict
//!   lands. The `events` table is the wire-format stream (#10); the
//!   normalized tables are same-transaction projections of it.
//! - Portability is `duhem export` — a self-contained bundle of the
//!   run header, event stream, and artifacts.

#[cfg(test)]
mod build_version;

/// Version of this build, including its short Git commit when available.
pub const BUILD_VERSION: &str = env!("DUHEM_BUILD_VERSION");

pub mod bundle;
pub mod claim_scope;
pub mod distributed;
pub mod event;
pub mod reader;
pub mod replay;
mod replay_process;
pub mod scores;
pub mod secret;
pub mod session;
pub mod store;
pub mod writer;

pub use bundle::{BUNDLE_VERSION, BundleArtifact, BundleRun, RunBundle};
pub use event::{
    BLOB_INLINE_THRESHOLD_BYTES, CleanupRegistration, Event, EventPayload, FlowOrigin,
    HEARTBEAT_PERIOD, ORPHAN_THRESHOLD, ObservationValue, RunOrigin, RunStatus, SCHEMA_VERSION,
    StepOutcome, StepPhase, VerdictState,
};
pub use reader::{ReadError, Trace};
pub use replay::{ReplayDivergence, ReplayError, ReplayedRun, replay, replay_aborted};
pub use secret::{COMMON_SECRET_WORDS, MaskedText, SHORT_SECRET_THRESHOLD, SecretRegistry};
pub use session::{
    SESSION_EVIDENCE_OBSERVATION, SESSION_EVIDENCE_VERSION, STEP_SCREENSHOT_OBSERVATION,
    SessionEvidence, SessionNetworkEntry, SessionPerformanceObservation, SessionStep, SessionVideo,
};
pub use store::{
    CriterionHistoryEntry, ProjectSummary, RunCursor, RunDisplayState, RunLineage, RunMeta,
    RunOverviewCounts, RunRecord, RunRootFilter, RunScope, RunTreeFilter, Span, SqliteStore, Store,
    StoreError, TargetStatus, VerificationRollup, dashboard_addr_path, derive_run_status,
    project_db_path, project_slug, state_root, verification_name,
};
pub use writer::{
    EvidenceWriter, Sha256Hex, WriterError, run_started, run_started_with_definition,
    run_started_with_definition_and_lineage, run_started_with_viewport,
};

/// Generate a new run id — a ULID (sortable, opaque, time-prefixed).
pub fn new_run_id() -> String {
    ulid::Ulid::new().to_string()
}

mod event_session;
