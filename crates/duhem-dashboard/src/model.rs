//! Wire shapes for the dashboard JSON API.
//!
//! The contract lives in the planning-resolution comment on issue #53;
//! these structs are its Rust rendering. The dashboard is a *view*
//! over evidence: every verdict here is the judge's recorded verdict
//! from `trace.jsonl` (or, for run-set rollups, the judge's
//! `aggregate_run_set` fold over recorded child verdicts) — nothing is
//! re-judged at the view layer.

use chrono::{DateTime, Utc};
use duhem_evidence::{Event, RunOrigin, RunStatus, StepOutcome, VerdictState};
use serde::Serialize;

fn is_zero(value: &u32) -> bool {
    *value == 0
}

/// Discriminates runs with recorded children from terminal leaves.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum EntryKind {
    Leaf,
    RunSet,
}

/// One row of `GET /api/runs`.
#[derive(Debug, Clone, Serialize)]
pub struct RunsListEntry {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target_repo: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub branch: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pr: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ci_url: Option<String>,
    /// The recorded run's ULID. Every row, including a run-set parent,
    /// is addressable via `/api/runs/:run_id`.
    pub run_id: String,
    pub verification: String,
    /// 1-based position among this store's runs of the same
    /// verification, ordered by `(started_at, run_id)`. A display aid
    /// only: it shifts if the store changes; `run_id` is the identifier.
    pub run_number: u32,
    pub started_at: Option<DateTime<Utc>>,
    pub duration_ms: Option<u64>,
    /// Judge-owned outcome. A finished unjudged run legitimately has
    /// no verdict.
    pub verdict: Option<VerdictState>,
    pub kind: EntryKind,
    pub status: RunStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub parent_run_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub origin: Option<RunOrigin>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub children: Option<Vec<RunsListEntry>>,
}

#[derive(Serialize)]
pub struct RunOverview {
    #[serde(flatten)]
    pub counts: duhem_evidence::RunOverviewCounts,
    pub recent: Vec<RunsListEntry>,
    pub trend: Vec<Option<&'static str>>,
}

/// `GET /api/runs/:run_id`.
#[derive(Debug, Clone, Serialize)]
pub struct RunDetail {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target_repo: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub branch: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pr: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ci_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub claim_scope: Option<duhem_summary::ClaimScope>,
    #[serde(skip_serializing_if = "duhem_summary::Scores::is_empty")]
    pub scores: duhem_summary::Scores,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub body_verdict: Option<VerdictState>,
    pub run_id: String,
    pub verification: String,
    /// Same derivation as [`RunsListEntry::run_number`].
    pub run_number: u32,
    pub started_at: Option<DateTime<Utc>>,
    pub duration_ms: Option<u64>,
    pub children: Vec<RunChildDetail>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub shards: Option<ShardCoverage>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub check_totals: Option<RunCheckTotals>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub native: Vec<NativeRunDetail>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub layers: Vec<duhem_summary::LayerTotals>,
    pub inputs: serde_json::Map<String, serde_json::Value>,
    pub verdict: Option<VerdictState>,
    pub status: RunStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    /// `true` when the trace carries `setup_finished { aborted: true }`
    /// (#20) — the run never reached its checks.
    pub setup_aborted: bool,
    /// `true` when the run recorded its Verification Definition source
    /// snapshot (#302) — the client fetches it from
    /// `GET /api/runs/:id/definition`. `false` for runs predating the
    /// snapshot field.
    pub has_definition: bool,
    /// Fixed `{width,height}` for headless runs; JSON null when a
    /// headed run follows its real window; omitted for legacy/page-free.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub viewport: Option<serde_json::Value>,
    /// Teardown failures are shown as evidence and never folded into
    /// the judge-owned verdict.
    pub cleanup: Vec<CleanupStepDetail>,
    /// All recorded lifecycle blocks for the Results navigator.
    pub lifecycle: Vec<LifecycleBlockDetail>,
    pub criteria: Vec<CriterionDetail>,
}

/// Read-time coverage of one distributed logical run.
#[derive(Debug, Clone, Serialize)]
pub struct ShardCoverage {
    pub total: usize,
    pub status: RunStatus,
    pub units: Vec<String>,
    pub arrived: Vec<ShardDetail>,
    pub missing: Vec<MissingShard>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ShardDetail {
    pub run_id: String,
    pub index: usize,
    pub total: usize,
    pub source: String,
    pub unit_count: usize,
    pub verdict: Option<VerdictState>,
    pub duration_ms: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct MissingShard {
    pub index: usize,
    pub units: Vec<String>,
}

/// One suite child listed on a parent run page.
#[derive(Debug, Clone, Serialize)]
pub struct RunChildDetail {
    pub run_id: String,
    pub verification: String,
    pub verdict: Option<VerdictState>,
    pub status: RunStatus,
    pub duration_ms: Option<u64>,
    pub check_totals: RunCheckTotals,
}

#[derive(Debug, Clone, Serialize)]
pub struct RunCheckTotals {
    pub pass: u32,
    pub fail: u32,
    pub inconclusive: u32,
    pub pending: u32,
    pub total: u32,
}

#[derive(Debug, Clone, Serialize)]
pub struct LifecycleBlockDetail {
    #[serde(flatten)]
    pub block: duhem_summary::LifecycleBlock,
    /// Raw lifecycle events for the existing step/flow presentation.
    pub timeline: Vec<Event>,
}

#[derive(Debug, Clone, Serialize)]
pub struct CleanupStepDetail {
    pub step_index: u32,
    pub uses: String,
    pub outcome: StepOutcome,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fixture_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub check_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub criterion_id: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct CriterionDetail {
    pub id: String,
    pub verdict: Option<VerdictState>,
    pub checks: Vec<CheckRef>,
}

#[derive(Debug, Clone, Serialize)]
pub struct CheckRef {
    #[serde(skip_serializing_if = "is_zero")]
    pub gated_judging_steps: u32,
    pub id: String,
    pub verdict: Option<VerdictState>,
}

/// `GET /api/runs/:run_id/checks/:crit::check`.
#[derive(Debug, Clone, Serialize)]
pub struct CheckDetail {
    #[serde(skip_serializing_if = "is_zero")]
    pub gated_judging_steps: u32,
    pub criterion_id: String,
    pub check_id: String,
    pub verdict: Option<VerdictState>,
    /// The ordered delivery-web layers this check crossed (#192 data,
    /// ④ view). Empty for pre-tag runs / untagged steps — the view
    /// renders "layer unknown" rather than guessing.
    pub spans: Vec<SpanModel>,
    /// The check's slice of the trace, in trace order: `step_started`,
    /// `step_observation`, `step_finished`, `assertion_evaluated`,
    /// `check_finished`. Events are rendered as-is (same wire shape as
    /// `trace.jsonl` lines) — the trace is the truth, the timeline is
    /// a filter over it.
    pub timeline: Vec<Event>,
    /// Check- and fixture-scoped blocks, in recorded order.
    pub lifecycle: Vec<LifecycleBlockDetail>,
    pub artifacts: Vec<ArtifactRef>,
    /// Synchronized browser evidence when the run carries the #337
    /// session document. `None` is the explicit old-run degradation path.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub replay: Option<ReplayModel>,
    /// Independent clocks and captures for named browser contexts.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub sessions: Vec<ReplayModel>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ReplayModel {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub session: Option<String>,
    pub version: u32,
    pub clock: String,
    pub duration_ms: f64,
    pub steps: Vec<ReplayStep>,
    pub network: Vec<duhem_evidence::SessionNetworkEntry>,
    pub performance: Vec<duhem_evidence::SessionPerformanceObservation>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub video: Option<ReplayVideo>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ReplayStep {
    pub step_index: u32,
    pub started_ms: f64,
    pub finished_ms: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub screenshot: Option<ArtifactRef>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub screenshot_ms: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub frame_error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ReplayVideo {
    pub started_ms: f64,
    pub finished_ms: f64,
    pub artifact: ArtifactRef,
}

/// One delivery-web span (④): a layer the check crossed, with the
/// executed step's outcome. `seq` links back to the opening
/// `step_started` event on the timeline.
#[derive(Debug, Clone, Serialize)]
pub struct SpanModel {
    pub seq: u64,
    pub layer: String,
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

/// `GET /api/verifications/:name/history` — the ② VD-over-time shape:
/// the verification's runs (newest first) and each criterion as a
/// stable spine with its verdict on every run it appeared in.
#[derive(Debug, Clone, Serialize)]
pub struct VerificationHistory {
    pub name: String,
    /// Newest first — the column axis of the spine table. Ordered by
    /// `started_at` (the #190 history queries' axis).
    pub runs: Vec<HistoryRun>,
    /// First-seen order across runs; the row axis.
    pub criteria: Vec<CriterionHistory>,
}

#[derive(Debug, Clone, Serialize)]
pub struct HistoryRun {
    pub run_id: String,
    pub started_at: Option<DateTime<Utc>>,
    pub verdict: Option<VerdictState>,
    pub duration_ms: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct CriterionHistory {
    pub criterion_id: String,
    /// One entry per run in `runs` order; `None` = the criterion did
    /// not appear on that run (VD edited between runs).
    pub verdicts: Vec<Option<VerdictState>>,
}

/// `GET /api/runs/:run_id/diff` (#211): the run compared against its
/// baseline — the most recent prior *passing* run of the same
/// verification + target (last-pass). The diff is evidence, never a
/// judge input: it only surfaces recorded transitions, it never
/// recomputes a verdict.
#[derive(Debug, Clone, Serialize)]
pub struct RunDiff {
    pub current: RunSide,
    /// `None` when the verification has no prior passing run to compare
    /// against — the view says "no passing baseline" rather than
    /// diffing two failures.
    pub baseline: Option<RunSide>,
    pub criteria: Vec<CriterionDiff>,
}

/// One end of a diff: a run's identity + recorded verdict.
#[derive(Debug, Clone, Serialize)]
pub struct RunSide {
    pub run_id: String,
    pub started_at: Option<DateTime<Utc>>,
    pub verdict: Option<VerdictState>,
}

#[derive(Debug, Clone, Serialize)]
pub struct CriterionDiff {
    pub id: String,
    pub baseline_verdict: Option<VerdictState>,
    pub current_verdict: Option<VerdictState>,
    /// `true` iff a baseline exists and the verdict differs — the view
    /// surfaces changed criteria first.
    pub changed: bool,
    pub checks: Vec<CheckDiff>,
}

#[derive(Debug, Clone, Serialize)]
pub struct CheckDiff {
    pub id: String,
    pub baseline_verdict: Option<VerdictState>,
    pub current_verdict: Option<VerdictState>,
    pub changed: bool,
    pub assertions: Vec<AssertionDiff>,
    /// The check's `capture/*` (and other blob) artifacts on each side,
    /// so the view can render baseline↔current evidence side by side
    /// and diff the HAR/screenshot itself.
    pub baseline_artifacts: Vec<ArtifactRef>,
    pub current_artifacts: Vec<ArtifactRef>,
}

#[derive(Debug, Clone, Serialize)]
pub struct AssertionDiff {
    pub assertion_index: u32,
    pub baseline_state: Option<VerdictState>,
    pub current_state: Option<VerdictState>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub baseline_detail: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub current_detail: Option<String>,
    pub changed: bool,
}

/// `GET /api/runs/:run_id/failure` (#216): the machine-readable
/// failure envelope for an agent reacting to a `fail` in CI —
/// everything needed to close the verify→repair loop without scraping
/// the SPA. Derived mechanically from the recorded trace; never a
/// judge input, no verdict recomputed. This is an agent-facing
/// contract (`docs/failure-envelope-contract.md`).
#[derive(Debug, Clone, Serialize)]
pub struct FailureEnvelope {
    /// Includes passing checks whose judging steps were gated. Tree-wide
    /// envelopes combine entries without per-run provenance because the
    /// existing summary type has no source-run fields.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub gated_checks: Vec<duhem_summary::CheckGatingSummary>,
    pub run_id: String,
    pub verification: String,
    pub verdict: Option<VerdictState>,
    /// One entry per non-passing check. Empty on a fully-passing run.
    pub failing: Vec<FailingCheck>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub failing_native: Vec<FailingNative>,
    /// Missing planned work after the grace window, omitted while pending.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub missing_shards: Vec<MissingShard>,
}

/// A native summary with source-run provenance and navigable blob addresses.
#[derive(Debug, Clone, Serialize)]
pub struct NativeRunDetail {
    pub run_id: String,
    #[serde(flatten)]
    pub summary: duhem_summary::NativeRunSummary,
    pub evidence: Vec<ArtifactRef>,
}

#[derive(Debug, Clone, Serialize)]
pub struct FailingNative {
    pub run_id: String,
    pub native_id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub layer: Option<String>,
    pub outcome: VerdictState,
    pub required: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
    pub failing_tests: Vec<duhem_summary::NativeTestFailure>,
    pub evidence: Vec<ArtifactRef>,
}

#[derive(Debug, Clone, Serialize)]
pub struct FailingCheck {
    /// Present when this item is part of a tree-wide parent envelope.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub run_id: Option<String>,
    /// Present when this item is part of a tree-wide parent envelope.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub verification: Option<String>,
    #[serde(skip_serializing_if = "is_zero")]
    pub gated_judging_steps: u32,
    pub criterion_id: String,
    pub check_id: String,
    pub verdict: Option<VerdictState>,
    /// The delivery-web layer chain the check crossed (#192), in order
    /// — `ui` / `api` / `data` / `runtime`. Empty for pre-tag runs.
    pub layers: Vec<String>,
    /// The non-passing assertions with their recorded cause.
    pub assertions: Vec<FailingAssertion>,
    /// The check's `capture/*` (and other blob) artifacts.
    pub artifacts: Vec<ArtifactRef>,
    /// The first request in this check's captured network (#204) whose
    /// status is an error (≥ 400) — usually the request that broke.
    /// `None` when there's no network capture or no error response.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub first_failing_request: Option<FailingRequest>,
}

#[derive(Debug, Clone, Serialize)]
pub struct FailingAssertion {
    pub assertion_index: u32,
    pub state: VerdictState,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct FailingRequest {
    pub method: String,
    pub url: String,
    pub status: u16,
}

/// A content-addressed blob referenced from the check's timeline.
#[derive(Debug, Clone, Serialize)]
pub struct ArtifactRef {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub session: Option<String>,
    /// The blob's sha-256 (the artifact id in `/artifact/:id` URLs).
    pub id: String,
    /// The observation's `output_name` (e.g. `body`, `stdout`) — what
    /// the step called this artifact, not a media type.
    pub kind: String,
    /// Where to fetch the bytes. Serve mode: the API artifact route.
    /// Static export rewrites this to the exported relative path.
    pub url: String,
    /// Non-zero replacements made while recording this text artifact,
    /// keyed by secret input name. Empty for unmasked/binary artifacts.
    #[serde(default, skip_serializing_if = "std::collections::BTreeMap::is_empty")]
    pub mask_counts: std::collections::BTreeMap<String, u64>,
}
