// Fetch layer over the duhem-dashboard JSON API (#53 contract).
//
// Every path here is *relative* and carries a `.json` suffix so the
// same code works against the live server (which aliases the
// suffixed paths) and a static export (where the snapshots are real
// `.json` files). With hash routing the document URL never leaves
// the app root, so relative fetches resolve against the right base
// in both modes.

export type Verdict = string; // "pass" | "fail" | "inconclusive:<cause>"
export type RunStatus = "pending" | "running" | "finished" | "aborted" | "orphaned";

export interface RunsListEntry {
  target_repo?: string;
  branch?: string;
  pr?: string;
  ci_url?: string;
  run_id: string;
  verification: string;
  /** 1-based position among the store's runs of this verification, by
   *  start time. Display only; `run_id` identifies the run. */
  run_number: number;
  started_at: string | null;
  duration_ms: number | null;
  verdict: Verdict | null;
  kind: "leaf" | "run-set";
  status: RunStatus;
  parent_run_id?: string;
  origin?: "suite" | "invocation" | "shard";
  children?: RunsListEntry[];
}

export interface CheckRef {
  gated_judging_steps?: number;
  id: string;
  verdict: Verdict | null;
}

export interface CriterionDetail {
  id: string;
  verdict: Verdict | null;
  checks: CheckRef[];
}

export interface RunCheckTotals {
  pass: number;
  fail: number;
  inconclusive: number;
  pending: number;
  total: number;
}

export interface RunChildDetail {
  run_id: string;
  verification: string;
  verdict: Verdict | null;
  status: RunStatus;
  duration_ms: number | null;
  check_totals: RunCheckTotals;
}

export interface NativeTestFailure {
  test_id: string;
  name: string;
  file?: string;
  message?: string;
}

export interface NativeRunDetail {
  run_id: string;
  id: string;
  layer?: string;
  outcome: Verdict;
  duration_ms: number;
  required: boolean;
  tests: number;
  counts?: { passed: number; failed: number; errored: number; skipped: number };
  detail?: string;
  failing_tests?: NativeTestFailure[];
  evidence: ArtifactRef[];
}

export interface LayerTotals {
  layer: string;
  tests: number;
  passed: number;
  failed: number;
  errored?: number;
  skipped?: number;
  inconclusive: number;
  duration_ms: number;
}

export interface FailingNative {
  run_id: string;
  native_id: string;
  layer?: string;
  outcome: Verdict;
  required: boolean;
  detail?: string;
  failing_tests: NativeTestFailure[];
  evidence: ArtifactRef[];
}

export interface MissingShard {
  index: number;
  units: string[];
}

export interface ShardCoverage {
  total: number;
  status: RunStatus;
  units: string[];
  arrived: {
    run_id: string;
    index: number;
    total: number;
    source: string;
    unit_count: number;
    verdict: Verdict | null;
    duration_ms: number | null;
  }[];
  missing: MissingShard[];
}

type Score = { value: number } | { missing_cause: string };

export interface RunDetail {
  target_repo?: string;
  branch?: string;
  pr?: string;
  ci_url?: string;
  shards?: ShardCoverage;
  check_totals?: RunCheckTotals;
  claim_scope?: ClaimScope;
  /** Non-verdict scores indexed by criterion, check and step ID. */
  scores?: Record<string, Record<string, Record<string, Score>>>;
  body_verdict?: Verdict;
  run_id: string;
  verification: string;
  run_number: number;
  started_at: string | null;
  duration_ms?: number | null;
  children?: RunChildDetail[];
  native?: NativeRunDetail[];
  layers?: LayerTotals[];
  inputs: Record<string, unknown>;
  verdict: Verdict | null;
  status: RunStatus;
  setup_aborted: boolean;
  error?: string;
  /** `true` when the run recorded its VD source snapshot (#302); the
   *  client then fetches it from `definitionUrl`. */
  has_definition: boolean;
  /** Fixed dimensions in headless mode; null means the headed window. */
  viewport?: { width: number; height: number } | null;
  cleanup?: CleanupStepDetail[];
  lifecycle?: LifecycleBlock[];
  criteria: CriterionDetail[];
}

export interface ClaimCounts {
  authored: number;
  selected: number;
  executed: number;
}

export interface ManifestSelection {
  authored: number;
  selected: number;
  directory?: string;
  filters?: string[];
  excluded?: { verification: string; reason: string }[];
}

export interface ClaimScope {
  criteria: ClaimCounts;
  checks: ClaimCounts;
  filters?: string[];
  excluded?: { criterion_id: string; check_id: string; reason: string }[];
  manifest?: ManifestSelection;
}

export interface LifecycleScopeSegment {
  kind: string;
  id: string;
}

export interface LifecycleStep {
  judgment?: Verdict;
  index: number;
  id?: string;
  uses: string;
  flow?: { name: string; invocation: string; inner_index: number; iteration?: number };
  outcome: "ok" | "error" | "timeout" | { skipped: { reason: string } };
  detail?: string;
  duration_ms: number;
}

export interface LifecycleBlock {
  cleanup_policy?: "required" | "diagnostic_only";
  registered_by?: { flow: string; call: string };
  phase: "setup" | "teardown";
  scope: LifecycleScopeSegment[];
  status: "passed" | "failed" | "aborted";
  started_at: string;
  duration_ms: number;
  steps: LifecycleStep[];
  failing_step?: number;
  timeline: TraceEvent[];
}

export interface CleanupStepDetail {
  step_index: number;
  uses: string;
  outcome: "ok" | "error" | "timeout" | { skipped: { reason: string; condition?: string; operands?: Record<string, unknown> } };
  fixture_name?: string;
  check_id?: string;
  criterion_id?: string;
}

export interface TraceEvent {
  seq: number;
  ts: string;
  kind: string;
  [key: string]: unknown;
}

export interface ArtifactRef {
  session?: string;
  id: string;
  kind: string;
  url: string;
  mask_counts?: Record<string, number>;
}

export interface SpanModel {
  seq: number;
  layer: string;
  ok: boolean;
  detail?: string;
}

export interface CheckDetail {
  gated_judging_steps?: number;
  criterion_id: string;
  check_id: string;
  verdict: Verdict | null;
  spans: SpanModel[];
  timeline: TraceEvent[];
  lifecycle?: LifecycleBlock[];
  artifacts: ArtifactRef[];
  replay?: ReplayModel;
  sessions?: ReplayModel[];
}

export interface ReplayStep {
  step_index: number;
  started_ms: number;
  finished_ms: number;
  screenshot?: ArtifactRef;
  screenshot_ms?: number;
  frame_error?: string;
}

export interface ReplayNetworkEntry {
  method: string;
  url: string;
  status: number;
  started_ms: number;
  duration_ms: number;
  wait_ms: number;
  receive_ms: number;
}

export interface ReplayPerformanceObservation {
  kind: string;
  name: string;
  started_ms: number;
  duration_ms: number;
  value?: number;
  unit?: string;
}

export interface ReplayModel {
  session?: string;
  version: number;
  clock: string;
  duration_ms: number;
  steps: ReplayStep[];
  network: ReplayNetworkEntry[];
  performance: ReplayPerformanceObservation[];
  video?: {
    started_ms: number;
    finished_ms: number;
    artifact: ArtifactRef;
  };
}

export interface FailingAssertion {
  assertion_index: number;
  state: Verdict;
  detail?: string;
}

export interface FailingCheck {
  run_id?: string;
  verification?: string;
  criterion_id: string;
  check_id: string;
  verdict: Verdict | null;
  layers: string[];
  assertions: FailingAssertion[];
  artifacts: ArtifactRef[];
  first_failing_request?: { method: string; url: string; status: number };
}

export interface FailureEnvelope {
  run_id: string;
  verification: string;
  verdict: Verdict | null;
  failing: FailingCheck[];
  failing_native?: FailingNative[];
  missing_shards?: MissingShard[];
}

export interface HistoryRun {
  run_id: string;
  started_at: string | null;
  verdict: Verdict | null;
  duration_ms: number | null;
}

export interface CriterionHistory {
  criterion_id: string;
  verdicts: (Verdict | null)[];
}

export interface VerificationHistory {
  name: string;
  runs: HistoryRun[];
  criteria: CriterionHistory[];
}

// #211 run-to-run diff.
export interface RunSide {
  run_id: string;
  started_at: string | null;
  verdict: Verdict | null;
}

export interface AssertionDiff {
  assertion_index: number;
  baseline_state: Verdict | null;
  current_state: Verdict | null;
  baseline_detail?: string;
  current_detail?: string;
  changed: boolean;
}

export interface CheckDiff {
  id: string;
  baseline_verdict: Verdict | null;
  current_verdict: Verdict | null;
  changed: boolean;
  assertions: AssertionDiff[];
  baseline_artifacts: ArtifactRef[];
  current_artifacts: ArtifactRef[];
}

export interface CriterionDiff {
  id: string;
  baseline_verdict: Verdict | null;
  current_verdict: Verdict | null;
  changed: boolean;
  checks: CheckDiff[];
}

export interface RunDiff {
  current: RunSide;
  baseline: RunSide | null;
  criteria: CriterionDiff[];
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) {
    throw new Error(`GET ${path}: ${res.status}`);
  }
  return (await res.json()) as T;
}

export interface RunsPage {
  entries: RunsListEntry[];
  nextCursor: string | null;
}

export interface RunOverview {
  total: number;
  pass: number;
  fail: number;
  inconclusive: number;
  running: number;
  verifications: number;
  failing_verifications: number;
  recent: RunsListEntry[];
  trend: ("pass" | "fail" | "inconclusive" | null)[];
}

export interface VerificationRollup {
  name: string;
  runs: number;
  started_at: string | null;
  verdict: Verdict | null;
  status: RunStatus | null;
}

export async function fetchRuns(query: string): Promise<RunsPage> {
  const path = query ? `api/runs.json?${query}` : "api/runs.json";
  const res = await fetch(path);
  if (!res.ok) throw new Error(`GET ${path}: ${res.status}`);
  const link = res.headers.get("link")?.match(/^<([^>]+)>; rel="next"$/)?.[1];
  const search = link?.split("?")[1];
  return {
    entries: (await res.json()) as RunsListEntry[],
    nextCursor: search ? new URLSearchParams(search).get("cursor") : null,
  };
}

export function fetchOverview(): Promise<RunOverview> {
  return getJson("api/overview.json");
}

export function fetchVerificationRollups(): Promise<VerificationRollup[]> {
  return getJson("api/verifications.json");
}

export function fetchRecentRuns(name?: string): Promise<RunsListEntry[]> {
  const path = name
    ? `api/verifications/${encodeURIComponent(name)}/recent.json`
    : "api/recent.json";
  return getJson(path);
}

export function fetchRun(runId: string): Promise<RunDetail> {
  return getJson(`api/runs/${encodeURIComponent(runId)}.json`);
}

export function fetchFailure(runId: string): Promise<FailureEnvelope> {
  return getJson(`api/runs/${encodeURIComponent(runId)}/failure.json`);
}

export function fetchCheck(
  runId: string,
  criterionId: string,
  checkId: string,
): Promise<CheckDetail> {
  const pair = encodeURIComponent(`${criterionId}::${checkId}`);
  return getJson(`api/runs/${encodeURIComponent(runId)}/checks/${pair}.json`);
}

export function fetchVerificationHistory(
  name: string,
): Promise<VerificationHistory> {
  return getJson(`api/verifications/${encodeURIComponent(name)}/history.json`);
}

export function fetchDiff(runId: string, baseline?: string): Promise<RunDiff> {
  const q = baseline ? `?baseline=${encodeURIComponent(baseline)}` : "";
  return getJson(`api/runs/${encodeURIComponent(runId)}/diff.json${q}`);
}

export function traceUrl(runId: string): string {
  return `api/runs/${encodeURIComponent(runId)}/trace.jsonl`;
}

export function definitionUrl(runId: string): string {
  return `api/runs/${encodeURIComponent(runId)}/definition`;
}

/** The recorded VD source snapshot (raw YAML, #302). Throws on a run
 *  that has no snapshot (older runs) — callers gate on `has_definition`. */
export async function fetchDefinition(runId: string): Promise<string> {
  const res = await fetch(definitionUrl(runId));
  if (!res.ok) throw new Error(`GET definition: ${res.status}`);
  return res.text();
}

export function liveUrl(runId: string): string {
  return `api/runs/${encodeURIComponent(runId)}/live`;
}
