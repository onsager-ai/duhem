//! The `Store` trait — the single-source-of-truth seam (#189).
//!
//! Runs live in a database, not in per-run JSONL files. The runtime
//! writes local events; opt-in ingest replicates replay-validated bundles.
//! Dashboard reader routes open a **read-only handle**. The
//! trait is the open-core boundary from #188: `SqliteStore` (local,
//! this crate) and a future hosted `PostgresStore` implement the same
//! surface.
//!
//! Write surface: [`Store::begin_run`] → [`Store::append_event`]* →
//! (a `run_finished` or `run_aborted` event seals the run — its fold
//! inserts a terminal row, after which further appends are rejected
//! by the DB). Judgment is folded separately when present.
//! Read surface: [`Store::get_run`] / [`Store::list_runs`] /
//! [`Store::run_events`] / [`Store::events_after`] /
//! [`Store::get_blob`].

mod ingest;
mod location;
mod sqlite;

pub use ingest::IngestError;

pub use location::{dashboard_addr_path, project_db_path, project_slug, state_root};
pub use sqlite::SqliteStore;

use std::collections::BTreeMap;
use std::path::PathBuf;

use async_trait::async_trait;
use chrono::{DateTime, Utc};
use thiserror::Error;

use crate::event::{Event, ORPHAN_THRESHOLD, RunOrigin, RunStatus, VerdictState};
use crate::writer::Sha256Hex;

#[derive(Debug, Error)]
pub enum StoreError {
    #[error("database error: {0}")]
    Db(#[from] sqlx::Error),
    #[error("migration error: {0}")]
    Migrate(#[from] sqlx::migrate::MigrateError),
    #[error("serialize error: {0}")]
    Serialize(#[from] serde_json::Error),
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("no duhem store at {0} (no runs recorded here yet)")]
    NotFound(PathBuf),
    #[error("unknown run: {0}")]
    UnknownRun(String),
    #[error("blob digest {0:?} is not a 64-char lowercase hex sha-256")]
    BadBlobDigest(String),
    #[error("cannot resolve a home/state directory for the duhem store")]
    NoStateDir,
    #[error("bad verdict token {0:?} in store")]
    BadVerdict(String),
    #[error("bad run status token {0:?} in store")]
    BadRunStatus(String),
    #[error("bad run origin token {0:?} in store")]
    BadRunOrigin(String),
}

/// Header recorded at `begin_run` — the store-level successor of the
/// on-disk `manifest.json`. The `run_started` event redundantly
/// carries the same facts so an exported event stream stays
/// self-describing.
#[derive(Debug, Clone)]
pub struct RunMeta {
    pub run_id: String,
    /// Definition path — which verification this run executed.
    pub verification: String,
    /// Trace wire version (`duhem_evidence::SCHEMA_VERSION`).
    pub schema_version: String,
    pub inputs: BTreeMap<String, serde_json::Value>,
    pub started_at: DateTime<Utc>,
    /// Parent + creation mode for nested runs (#348).
    pub lineage: RunLineage,
    /// Scoping + provenance (#190). Defaults to unattributed; #191's
    /// resolution ladder populates it for real runs.
    pub scope: RunScope,
}

/// Scoping + two-repo provenance for one run (#190):
/// `workspace → project → verification` addressing plus
/// `verifier_repo@sha VERIFIES target_repo@sha`.
///
/// `project_id` is a best-effort identity **hint stored as-is** (a
/// declared `project:`, a normalized remote — #191 decides); the hub
/// reconciles hints to forge repo-IDs (#188). Locally the workspace
/// is always the `local` sentinel.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct RunScope {
    pub project_id: Option<String>,
    /// The repo the Verification Definition lives in.
    pub verifier_repo: Option<String>,
    pub verifier_sha: Option<String>,
    /// The repo of the artifact under test.
    pub target_repo: Option<String>,
    pub target_sha: Option<String>,
    /// CI branch, pull/merge request identifier and job URL (#673).
    pub branch: Option<String>,
    pub pr: Option<String>,
    pub ci_url: Option<String>,
}

/// Recorded relationship to another run. Root and pre-lineage runs
/// carry neither field.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct RunLineage {
    pub parent_run_id: Option<String>,
    pub origin: Option<RunOrigin>,
}

/// One run as the store knows it: runtime lifecycle and judge verdict
/// are independent projections over the append-only event stream.
#[derive(Debug, Clone)]
pub struct RunRecord {
    pub run_id: String,
    pub verification: String,
    pub schema_version: String,
    pub inputs: BTreeMap<String, serde_json::Value>,
    pub started_at: DateTime<Utc>,
    pub status: RunStatus,
    pub verdict: Option<VerdictState>,
    pub finished_at: Option<DateTime<Utc>>,
    pub duration_ms: Option<u64>,
    /// Last persisted proof of runtime ownership. `run_started` is the
    /// initial heartbeat for traces that have not emitted a beat yet.
    pub last_heartbeat_at: DateTime<Utc>,
    /// Server receipt time when replicated, independent of the producer clock.
    pub received_at: Option<DateTime<Utc>>,
    /// Recorded lineage (#348).
    pub lineage: RunLineage,
    /// Scoping + provenance (#190). All-`None` for runs recorded
    /// before the scoping migration or without attribution.
    pub scope: RunScope,
}

/// Last row from a newest-first page, including the tie breaker.
pub type RunCursor = (DateTime<Utc>, String);

/// Scope exact matches to top-level runs.
#[derive(Default)]
pub struct RunRootFilter {
    pub repo: Option<String>,
    pub branch: Option<String>,
    pub pr: Option<String>,
}

/// Extra dashboard filters match a run anywhere in a selected root's tree.
#[derive(Default)]
pub struct RunTreeFilter {
    pub verification: Option<String>,
    pub verdicts: Vec<String>,
    pub statuses: Vec<String>,
    pub from: Option<String>,
    pub to: Option<String>,
}

#[derive(serde::Serialize)]
pub struct RunDisplayState {
    pub run_id: String,
    pub verdict: Option<VerdictState>,
    pub status: RunStatus,
}

#[derive(serde::Serialize)]
pub struct RunOverviewCounts {
    pub total: u64,
    pub pass: u64,
    pub fail: u64,
    pub inconclusive: u64,
    pub running: u64,
    pub verifications: u64,
    pub failing_verifications: u64,
}

#[derive(serde::Serialize)]
pub struct VerificationRollup {
    pub name: String,
    pub runs: u64,
    pub started_at: Option<DateTime<Utc>>,
    pub verdict: Option<VerdictState>,
    pub status: Option<RunStatus>,
}

/// Derive lifecycle at a caller-supplied clock instant. Terminal
/// markers always win; only unterminated runs consult heartbeat age.
pub fn derive_run_status(
    terminal: Option<RunStatus>,
    last_heartbeat_at: DateTime<Utc>,
    now: DateTime<Utc>,
) -> RunStatus {
    if let Some(status) = terminal {
        return status;
    }
    let age = now
        .signed_duration_since(last_heartbeat_at)
        .to_std()
        .unwrap_or_default();
    if age >= ORPHAN_THRESHOLD {
        RunStatus::Orphaned
    } else {
        RunStatus::Running
    }
}

/// One project row in the portfolio rollup (#190): a project's run
/// count, distinct verifications, and its most recent run's verdict.
/// `project_id: None` is the unattributed bucket (runs recorded
/// without a project hint).
#[derive(Debug, Clone)]
pub struct ProjectSummary {
    pub project_id: Option<String>,
    pub run_count: u64,
    pub verification_count: u64,
    pub latest_run_id: Option<String>,
    pub latest_started_at: Option<DateTime<Utc>>,
    pub latest_verdict: Option<VerdictState>,
}

/// One criterion verdict on one historical run of a verification —
/// the ② VD-over-time row (#190): the criterion is the stable spine,
/// its verdict tracked across runs.
#[derive(Debug, Clone)]
pub struct CriterionHistoryEntry {
    pub run_id: String,
    pub started_at: DateTime<Utc>,
    pub criterion_id: String,
    pub verdict: VerdictState,
}

/// One delivery-web span (#192): a layer-tagged step a check (or the
/// setup phase, `check_id: None`) crossed, with the step's outcome.
/// A check's ordered span set is the `auth → api → data → runtime`
/// chain the ④ view renders; a failing span pinpoints the broken
/// layer.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Span {
    /// Seq of the opening `step_started` event — the evidence link.
    pub seq: u64,
    pub check_id: Option<String>,
    pub layer: String,
    pub ok: bool,
    /// Outcome token when not ok (`error` / `timeout`).
    pub detail: Option<String>,
}

/// The asymmetric-trust answer for one target coordinate (#190):
/// what the latest recorded run against `target_repo@target_sha`
/// concluded, and whether that sha is blocked. With provenance in
/// rows, "a target PR at a fail-verdict sha cannot self-attest" is a
/// `SELECT`, not doctrine.
#[derive(Debug, Clone)]
pub struct TargetStatus {
    pub target_repo: String,
    pub target_sha: String,
    pub latest_run_id: String,
    pub latest_verdict: Option<VerdictState>,
    /// `true` unless the latest recorded run for this sha passed. An
    /// unfinished (verdict-less) run blocks: absence of a verdict is
    /// not attestation.
    pub blocked: bool,
}

/// The storage seam. Object-safe (`Arc<dyn Store>`) so the runtime,
/// CLI, and dashboard stay backend-agnostic.
#[async_trait]
pub trait Store: Send + Sync {
    /// Record the run header. Must be called once before any
    /// `append_event` for that run.
    async fn begin_run(&self, meta: &RunMeta) -> Result<(), StoreError>;

    /// Append one event (seq/ts already stamped by the writer) and
    /// fold its derived projection rows (assertions, checks, criteria,
    /// run verdict) in the same transaction. Appending the
    /// A terminal lifecycle event seals the run.
    async fn append_event(&self, run_id: &str, event: &Event) -> Result<(), StoreError>;

    /// Store a content-addressed blob. Idempotent: identical content
    /// returns the same address without rewriting.
    async fn put_blob(&self, bytes: &[u8]) -> Result<Sha256Hex, StoreError>;

    async fn get_run(&self, run_id: &str) -> Result<Option<RunRecord>, StoreError>;

    /// All runs, most recent first.
    async fn list_runs(&self) -> Result<Vec<RunRecord>, StoreError>;

    /// Select top-level IDs before loading their evidence or descendants.
    async fn run_root_page(
        &self,
        filter: &RunRootFilter,
        before: Option<&RunCursor>,
        limit: u32,
    ) -> Result<Vec<RunCursor>, StoreError>;

    /// Load records only for the selected roots and their descendants.
    async fn run_trees(&self, roots: &[String]) -> Result<Vec<RunRecord>, StoreError>;

    /// One-based chronological ordinals by displayed verification name.
    async fn run_numbers(&self, records: &[RunRecord]) -> Result<Vec<u32>, StoreError>;

    async fn filtered_run_roots(
        &self,
        scope: &RunRootFilter,
        filter: &RunTreeFilter,
        before: Option<&RunCursor>,
        limit: u32,
        overrides: &[RunDisplayState],
    ) -> Result<Vec<RunCursor>, StoreError>;

    async fn distributed_roots(&self) -> Result<Vec<String>, StoreError>;

    async fn run_overview_counts(
        &self,
        overrides: &[RunDisplayState],
    ) -> Result<RunOverviewCounts, StoreError>;

    async fn verification_rollups(
        &self,
        overrides: &[RunDisplayState],
    ) -> Result<Vec<VerificationRollup>, StoreError>;

    /// Newest visible runs, or newest top-level rows for a named verification.
    async fn recent_run_ids(
        &self,
        verification: Option<&str>,
        limit: u32,
    ) -> Result<Vec<String>, StoreError>;

    /// The full event stream for a run, in seq order — the replay
    /// input and the export source.
    async fn run_events(&self, run_id: &str) -> Result<Vec<Event>, StoreError>;

    /// Recorded events of one kind, ordered by sequence.
    async fn run_events_of_kind(&self, run_id: &str, kind: &str) -> Result<Vec<Event>, StoreError>;

    /// Events with `seq > after`, in seq order. `after = -1` returns
    /// the full stream. This is the live-tail primitive for SSE.
    async fn events_after(&self, run_id: &str, after: i64) -> Result<Vec<Event>, StoreError>;

    async fn get_blob(&self, sha256: &str) -> Result<Option<Vec<u8>>, StoreError>;

    /// Portfolio rollup (#190): runs grouped by project, most recent
    /// activity first, with the unattributed bucket last.
    async fn portfolio(&self) -> Result<Vec<ProjectSummary>, StoreError>;

    /// All runs of one verification (by leaf name), newest first —
    /// the run axis of the ② VD-over-time view.
    async fn verification_history(&self, name: &str) -> Result<Vec<RunRecord>, StoreError>;

    /// Per-criterion verdicts across all runs of one verification,
    /// newest run first — the criterion spine of ② VD-over-time.
    async fn criterion_history(&self, name: &str)
    -> Result<Vec<CriterionHistoryEntry>, StoreError>;

    /// The asymmetric-trust query (#190): the latest recorded run
    /// against `target_repo@target_sha` and whether that sha is
    /// blocked. `None` = no run recorded for that coordinate (caller
    /// policy decides what no-evidence means).
    async fn target_status(
        &self,
        target_repo: &str,
        target_sha: &str,
    ) -> Result<Option<TargetStatus>, StoreError>;

    /// The ordered delivery-web spans one check crossed (#192) — the
    /// ④ view's data. Empty for pre-tag runs and untagged steps
    /// ("layer unknown", never guessed).
    async fn check_spans(&self, run_id: &str, check_id: &str) -> Result<Vec<Span>, StoreError>;
}

/// Serialize a verdict to its bare wire token (`pass` / `fail` /
/// `inconclusive:<cause>`) for storage in a TEXT column — queryable
/// without JSON quoting.
pub(crate) fn verdict_token(v: &VerdictState) -> Result<String, StoreError> {
    match serde_json::to_value(v)? {
        serde_json::Value::String(s) => Ok(s),
        other => Ok(other.to_string()),
    }
}

pub(crate) fn parse_verdict(token: &str) -> Result<VerdictState, StoreError> {
    serde_json::from_value(serde_json::Value::String(token.to_string()))
        .map_err(|_| StoreError::BadVerdict(token.to_string()))
}

pub(crate) fn is_valid_sha256_hex(s: &str) -> bool {
    s.len() == 64 && s.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
}

/// Canonical verification name for a definition path — the CLI
/// `leaf_name` rule: a `duhem.yml` / `duhem.yaml` leaf is named by
/// its parent directory, anything else by its file stem. The store
/// folds `verifications` dimension rows with this name (#190); the
/// dashboard displays it.
pub fn verification_name(definition_path: &str) -> String {
    let path = std::path::Path::new(definition_path);
    let file_name = path.file_name().and_then(|n| n.to_str());
    if matches!(file_name, Some("duhem.yml") | Some("duhem.yaml"))
        && let Some(parent) = path.parent()
        && let Some(name) = parent.file_name().and_then(|n| n.to_str())
        && !name.is_empty()
        && name != "."
        && name != ".."
    {
        return name.to_string();
    }
    path.file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("verification")
        .to_string()
}

/// Deterministic `verifications` dimension key (#190):
/// `<project>#<name>`, or bare `<name>` for unattributed runs.
pub(crate) fn verification_key(project_id: Option<&str>, name: &str) -> String {
    match project_id {
        Some(p) => format!("{p}#{name}"),
        None => name.to_string(),
    }
}
