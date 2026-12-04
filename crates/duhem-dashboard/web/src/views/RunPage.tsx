import { GatedJudgingNotice } from "../components/GatedJudgingNotice";
import { ClaimScopeNotice } from "../components/ClaimScopeNotice";
// Run report (#86): the run summary panel — a check-verdict roll-up,
// run metadata, and inputs — rendered inside the shared RunScaffold
// tree (criteria → checks in the rail, this summary in the panel).
// Live runs (#84) fold their SSE stream in RunScaffold's `useRun`; this
// pane reads the run from the `/run/:runId` layout route (#694).

import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  fetchFailure,
  traceUrl,
  type FailureEnvelope,
  type LifecycleBlock,
  type RunDetail,
} from "../api";
import { lifecycleFailure, lifecycleHref, lifecycleScopePath } from "../lifecycle";
import { formatDuration, formatStartedAt } from "../ui";
import { FirstFailureLink, RunTree, useScaffoldRun } from "./RunScaffold";
import { RecordedOutcomes, SummaryCheckEvidence, summaryCheck } from "./RunSummaryEvidence";
import { NativeFailures, NativeRuns } from "./NativeRuns";
import { Shards } from "./Shards";

// #280 Phase 2/3: an Allure-style status roll-up for a run — a donut of
// the check verdicts plus a count legend. Mechanically derived from the
// recorded criterion → check verdicts, never re-judged.
export interface StatusTally {
  pass: number;
  fail: number;
  inconclusive: number;
  pending: number;
  total: number;
}

function tallyVerdicts(verdicts: (string | null)[]): StatusTally {
  const t: StatusTally = { pass: 0, fail: 0, inconclusive: 0, pending: 0, total: 0 };
  for (const v of verdicts) {
    t.total++;
    if (v === "pass") t.pass += 1;
    else if (v === "fail") t.fail += 1;
    else if (v && v.startsWith("inconclusive")) t.inconclusive += 1;
    else t.pending += 1;
  }
  return t;
}

export function tallyChecks(criteria: RunDetail["criteria"]): StatusTally {
  return tallyVerdicts(
    criteria.flatMap((criterion) =>
      criterion.checks.map((check) => check.verdict),
    ),
  );
}

export function tallyCriteria(criteria: RunDetail["criteria"]): StatusTally {
  return tallyVerdicts(criteria.map((criterion) => criterion.verdict));
}

const DONUT_SEGMENTS: { key: keyof Omit<StatusTally, "total">; cls: string; label: string }[] = [
  { key: "pass", cls: "seg-pass", label: "passed" },
  { key: "fail", cls: "seg-fail", label: "failed" },
  { key: "inconclusive", cls: "seg-inconclusive", label: "inconclusive" },
  { key: "pending", cls: "seg-pending", label: "pending" },
];

// A pure-SVG donut: each status is an arc whose length is its share of
// the total, stacked by advancing the dash offset. Total in the middle.
export function StatusDonut({ tally }: { tally: StatusTally }) {
  const total = tally.total || 1;
  const r = 42;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  const arcs = DONUT_SEGMENTS.map((s) => {
    const n = tally[s.key];
    if (n === 0) return null;
    const len = (n / total) * circ;
    const arc = (
      <circle
        key={s.key}
        className={`donut-seg ${s.cls}`}
        cx="50"
        cy="50"
        r={r}
        strokeDasharray={`${len} ${circ - len}`}
        strokeDashoffset={-offset}
      />
    );
    offset += len;
    return arc;
  });
  return (
    <div className="status-summary" data-testid="status-summary">
      <svg
        className="donut"
        viewBox="0 0 100 100"
        width="88"
        height="88"
        role="img"
        aria-label={`${tally.pass} passed, ${tally.fail} failed, ${tally.inconclusive} inconclusive of ${tally.total} checks`}
      >
        <circle className="donut-track" cx="50" cy="50" r={r} />
        {arcs}
        <text className="donut-center" x="50" y="52" textAnchor="middle">
          {tally.total}
        </text>
      </svg>
      <ul className="status-counts">
        {DONUT_SEGMENTS.map((s) => (
          <li key={s.key} className={`count ${s.cls}`} data-testid={`count-${s.key}`}>
            <span className="count-n">{tally[s.key]}</span> {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function RunPage() {
  return <RunSummary run={useScaffoldRun()} />;
}

// The Summary panel: a check-verdict roll-up, where the run came from,
// and the inputs it ran against. The per-check evidence lives one click
// away in the rail — this is the "what happened overall" view. Every
// number is derived mechanically from the recorded criterion → check
// verdicts (`tallyChecks`), never re-judged.
const SUMMARY_TILES: {
  key: keyof Omit<StatusTally, "total">;
  label: string;
  tone: string;
}[] = [
  { key: "pass", label: "Passed", tone: "text-pass" },
  { key: "fail", label: "Failed", tone: "text-fail" },
  { key: "inconclusive", label: "Inconclusive", tone: "text-inconclusive" },
  { key: "pending", label: "Pending", tone: "text-muted-foreground" },
];

const BAR_SEGMENTS: { key: keyof Omit<StatusTally, "total">; cls: string }[] = [
  { key: "pass", cls: "bg-pass" },
  { key: "fail", cls: "bg-fail" },
  { key: "inconclusive", cls: "bg-inconclusive" },
  { key: "pending", cls: "bg-foreground/25" },
];

function StatusBreakdown({
  label,
  tally,
}: {
  label: "Checks" | "Criteria";
  tally: StatusTally;
}) {
  const total = tally.total || 1;
  const id = `status-${label.toLowerCase()}`;
  return (
    <section aria-labelledby={id}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 id={id} className="text-sm font-semibold">
          {label}
        </h3>
        <span className="text-xs text-muted-foreground">
          {tally.total} total
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SUMMARY_TILES.map((tile) => (
          <div key={tile.key} data-testid={`${label.toLowerCase()}-${tile.key}`}>
            <div className={`text-2xl font-semibold tabular-nums ${tile.tone}`}>
              {tally[tile.key]}
            </div>
            <div className="text-xs text-muted-foreground">{tile.label}</div>
          </div>
        ))}
      </div>
      <div
        className="mt-3 flex h-2 overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={`${label}: ${tally.pass} passed, ${tally.fail} failed, ${tally.inconclusive} inconclusive, ${tally.pending} pending`}
      >
        {BAR_SEGMENTS.map((seg) =>
          tally[seg.key] > 0 ? (
            <div
              key={seg.key}
              className={seg.cls}
              style={{ width: `${(tally[seg.key] / total) * 100}%` }}
            />
          ) : null,
        )}
      </div>
    </section>
  );
}

// Setup and cleanup outcomes beside the check and criterion tiles (#694):
// a failed required cleanup fails the run while every check passes, so
// the tiles alone would read as all-clear. Counts only; recorded status
// and policy, never re-judged.
export function LifecycleTally({ blocks }: { blocks: LifecycleBlock[] }) {
  const rows = [
    { phase: "setup" as const, label: "Setup" },
    { phase: "teardown" as const, label: "Cleanup" },
  ]
    .map(({ phase, label }) => {
      const phaseBlocks = blocks.filter((block) => block.phase === phase);
      const failed = phaseBlocks.filter((block) => block.status !== "passed");
      return {
        phase,
        label,
        total: phaseBlocks.length,
        passed: phaseBlocks.length - failed.length,
        failed: failed.length,
        required: failed.filter((block) => block.cleanup_policy === "required").length,
      };
    })
    .filter((row) => row.total > 0);
  return (
    <section aria-labelledby="status-lifecycle" data-testid="lifecycle-tally">
      <h3 id="status-lifecycle" className="mb-2 text-sm font-semibold">
        Lifecycle
      </h3>
      <dl className="space-y-1 text-sm">
        {rows.map((row) => (
          <div key={row.phase} className="flex flex-wrap gap-x-2" data-testid={`lifecycle-tally-${row.phase}`}>
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="tabular-nums">
              {row.passed} passed · <span className={row.failed > 0 ? "text-fail" : undefined}>{row.failed} failed</span>
              {row.phase === "teardown" && row.required > 0 && ` (${row.required} required)`}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function RunSummary({ run }: { run: RunDetail }) {
  const hasChildren = (run.children?.length ?? 0) > 0;
  const checks = run.check_totals ?? tallyChecks(run.criteria);
  const criteria = tallyCriteria(run.criteria);
  const inputs = Object.entries(run.inputs);
  const [search] = useSearchParams();
  const selected = summaryCheck(run, search.get("check"));
  const failed = run.verdict === "fail";
  const [failureEnvelope, setFailureEnvelope] = useState<FailureEnvelope | null>(null);
  const [failureError, setFailureError] = useState(false);
  useEffect(() => {
    setFailureEnvelope(null);
    setFailureError(false);
    if (!run.children?.length) return;
    let live = true;
    fetchFailure(run.run_id)
      .then((envelope) => live && setFailureEnvelope(envelope))
      .catch(() => live && setFailureError(true));
    return () => {
      live = false;
    };
  }, [run.run_id, run.children?.length, run.native?.length, run.status]);
  return (
    <div className="min-w-0 max-w-full space-y-5" data-testid="run-summary">
      {run.body_verdict && <p className="border-l-2 border-fail px-4 py-3 text-sm">Gate: {run.verdict}. Body: {run.body_verdict}. Required verification did not pass.</p>}
      {run.setup_aborted && (
        <div className="border-l-2 border-fail bg-fail/5 px-4 py-3 text-sm text-fail">
          Setup aborted — no checks ran. The verdict reflects the abort, not the
          artifact.
        </div>
      )}
      {(run.lifecycle ?? []).some((block) => block.phase === "teardown" && block.status !== "passed") && (
        <div className="border-l-2 border-muted-foreground/50 bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
          Cleanup failures are retained below with each block&apos;s policy.
        </div>
      )}

      {run.shards && <>
        <Shards coverage={run.shards} />
        <p aria-label="Aggregated checks" className="text-sm text-muted-foreground">
          Checks: {checks.total} total · {checks.pass} passed · {checks.fail} failed · {checks.inconclusive} inconclusive · {checks.pending} pending
        </p>
      </>}
      {hasChildren && !run.shards && (
        <section aria-labelledby="run-children-heading" className="space-y-3">
          <h3 id="run-children-heading" className="text-sm font-semibold">
            Runs
          </h3>
          <ol aria-label="Runs" className="divide-y rounded-md border">
            {(run.children ?? []).map((child) => (
              <li
                key={child.run_id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
              >
                <Link
                  className="font-medium hover:underline"
                  to={`/run/${encodeURIComponent(child.run_id)}`}
                >
                  {child.verification}
                </Link>
                <span className="text-muted-foreground">
                  {child.verdict ?? child.status}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {child.duration_ms === null
                    ? "duration unavailable"
                    : formatDuration(child.duration_ms)}
                </span>
                <span className="text-muted-foreground">
                  {child.check_totals.pass}/{child.check_totals.total} passed · {child.check_totals.fail} failed
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {hasChildren && (
        <section aria-labelledby="run-failures-heading" className="space-y-3">
          <h3 id="run-failures-heading" className="text-sm font-semibold">
            Failures
          </h3>
          {failureEnvelope && (failureEnvelope.failing.length > 0 || (failureEnvelope.failing_native?.length ?? 0) > 0 || (failureEnvelope.missing_shards?.length ?? 0) > 0) ? (
            <>
            <NativeFailures failures={failureEnvelope.failing_native ?? []} />
            {failureEnvelope.missing_shards?.map((shard) => (
              <p key={shard.index} className="break-all text-sm text-inconclusive">
                Shard {shard.index} inconclusive: missing units {shard.units.join(", ") || "(empty partition)"}
              </p>
            ))}
            <ol aria-label="Failures" className="space-y-2">
              {failureEnvelope.failing.map((failure, index) => {
                const childId = failure.run_id ?? run.run_id;
                return (
                  <li
                    key={`${childId}:${failure.criterion_id}:${failure.check_id}:${index}`}
                  >
                    <Link
                      className="text-fail hover:underline"
                      to={`/run/${encodeURIComponent(childId)}/check/${encodeURIComponent(`${failure.criterion_id}::${failure.check_id}`)}`}
                    >
                      {failure.verification ?? run.verification} · {failure.criterion_id}::{failure.check_id}
                    </Link>
                  </li>
                );
              })}
            </ol>
            </>
          ) : (
            // Only a loaded envelope may claim absence; loading and fetch
            // errors must not read as "no failures".
            <p className="text-sm text-muted-foreground">
              {failureEnvelope
                ? "No failures recorded."
                : failureError
                  ? "Failures could not be loaded."
                  : "Loading failures…"}
            </p>
          )}
        </section>
      )}
      <NativeRuns run={run} />
      <LifecycleList runId={run.run_id} blocks={(run.lifecycle ?? []).filter((block) => block.scope.length <= 1)} />

      {!hasChildren && run.criteria.flatMap((criterion) => criterion.checks
        .filter((check) => (check.gated_judging_steps ?? 0) > 0)
        .map((check) => (
          <p key={`${criterion.id}::${check.id}`}>
            <Link to={`/run/${encodeURIComponent(run.run_id)}/check/${encodeURIComponent(`${criterion.id}::${check.id}`)}`}>
              {criterion.id}::{check.id}
            </Link>{": "}
            <GatedJudgingNotice count={check.gated_judging_steps} />
          </p>
        )))}

      {run.scores && (
        <section aria-labelledby="run-scores-heading" className="space-y-2">
          <h2 id="run-scores-heading" className="font-semibold">Scores (non-verdict)</h2>
          <dl className="space-y-2 break-words">
            {Object.entries(run.scores).flatMap(([criterion, checks]) =>
              Object.entries(checks).flatMap(([check, steps]) =>
                Object.entries(steps).map(([id, score]) => (
                  <div key={JSON.stringify([criterion, check, id])}>
                    <dt className="font-medium">{id}</dt>
                    <dd>{"value" in score ? score.value : `Missing (${score.missing_cause})`}</dd>
                    <dd className="text-muted-foreground">{criterion} / {check}</dd>
                  </div>
                )),
              ),
            )}
          </dl>
        </section>
      )}

      <div className={selected ? "run-summary-with-tree" : "dashboard-with-aside"}>
        <div className="min-w-0 space-y-4">
          {failed && (
            <div className="run-first-failure min-w-0 rounded-xl border border-fail/30 bg-(--onsager-status-bad-fill) p-4">
              <FirstFailureLink run={run} />
            </div>
          )}
          {selected && (
            <div className={run.verdict === "pass" && run.claim_scope ? "check-overview" : undefined}>
              {run.verdict === "pass" && <ClaimScopeNotice scope={run.claim_scope} />}
              <SummaryCheckEvidence
                key={JSON.stringify([run.run_id, selected.criterionId, selected.checkId])}
                runId={run.run_id}
                criterionId={selected.criterionId}
                checkId={selected.checkId}
              />
            </div>
          )}
          {!failed && (!selected || run.verdict !== "pass") && <ClaimScopeNotice scope={run.claim_scope} />}
          {failed && run.criteria.length > 0 && <RecordedOutcomes run={run} />}
          {!hasChildren && !selected && !failed && (
            <p className="text-muted-foreground">
              Select a check in Results to inspect its steps, assertions, and evidence.
            </p>
          )}
        </div>
        <div className="min-w-0 space-y-4">
          {failed && <ClaimScopeNotice scope={run.claim_scope} />}
          {/* Checks and criteria have separate denominators. */}
          {!hasChildren && (
            <div className="min-w-0 space-y-4 rounded-xl border bg-card p-4">
              <StatusBreakdown label="Checks" tally={checks} />
              <div className="border-t pt-4">
                <StatusBreakdown label="Criteria" tally={criteria} />
              </div>
              {(run.lifecycle?.length ?? 0) > 0 && (
                <div className="border-t pt-4">
                  <LifecycleTally blocks={run.lifecycle ?? []} />
                </div>
              )}
            </div>
          )}
          <section aria-labelledby="run-evidence" className="min-w-0 space-y-3 rounded-xl border bg-card p-4">
            <h3 id="run-evidence" className="text-lg font-semibold">Run evidence</h3>
            <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="mb-0.5 text-sm text-muted-foreground">Started</dt>
                <dd className="font-medium">{formatStartedAt(run.started_at)}</dd>
              </div>
              {run.viewport !== undefined && (
                <div>
                  <dt className="mb-0.5 text-sm text-muted-foreground">Viewport</dt>
                  <dd className="font-medium" data-testid="run-viewport">
                    {run.viewport === null
                      ? "Follows headed window"
                      : `${run.viewport.width}×${run.viewport.height}`}
                  </dd>
                </div>
              )}
              <div className="min-w-0">
                <dt className="mb-0.5 text-sm text-muted-foreground">Run ID</dt>
                <dd className="break-all font-mono">{run.run_id}</dd>
              </div>
              <div>
                <dt className="mb-0.5 text-sm text-muted-foreground">Evidence</dt>
                <dd className="flex flex-wrap gap-x-4 gap-y-1">
                  <Link
                    to={`/run/${encodeURIComponent(run.run_id)}/diff`}
                    className="text-brand hover:underline"
                  >
                    compare to baseline
                  </Link>
                  <a
                    href={traceUrl(run.run_id)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-brand hover:underline"
                  >
                    raw trace.jsonl
                  </a>
                </dd>
              </div>
            </dl>

            {inputs.length > 0 && (
              <details className="min-w-0 max-w-full overflow-hidden border-y text-sm">
                <summary className="select-none py-2.5 font-medium hover:text-foreground">
                  Run configuration
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    {inputs.length} input{inputs.length === 1 ? "" : "s"}
                  </span>
                </summary>
                <div className="min-w-0 space-y-4 border-t py-4">
                  <p className="text-sm text-muted-foreground">
                    Exact recorded inputs for debugging and reproduction.
                  </p>
                  <dl className="min-w-0 space-y-3">
                    {inputs.map(([key, value]) => (
                      <div key={key} className="min-w-0">
                        <dt className="break-all font-mono text-sm font-semibold">
                          {key}
                        </dt>
                        <dd className="mt-1 min-w-0">
                          <code className="block max-w-full whitespace-pre-wrap break-all rounded bg-muted px-2 py-1.5 font-mono text-sm">
                            {JSON.stringify(value)}
                          </code>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </details>
            )}
          </section>
        </div>
        {!failed && selected && (
          <aside className="summary-tree min-w-0 rounded-xl border bg-card p-3">
            <h3 className="mb-2 text-lg font-semibold">Criteria and checks</h3>
            <RunTree run={run} activePair={selected.pair} summarySelection />
          </aside>
        )}
      </div>
    </div>
  );
}

export { lifecycleScopePath } from "../lifecycle";

export function LifecycleList({ blocks, runId }: { blocks: LifecycleBlock[]; runId?: string }) {
  if (blocks.length === 0) return null;
  return (
    <section aria-label="Lifecycle" data-testid="run-lifecycle" className="space-y-2 border-y py-4">
      <h3 className="text-sm font-semibold">Lifecycle</h3>
      <ul className="space-y-1 text-sm">
        {blocks.map((block, index) => (
          <li key={`${block.started_at}-${index}`}>
            {runId ? <Link to={lifecycleHref(runId, block)} className="text-brand hover:underline"><span className="font-mono">{lifecycleScopePath(block)}</span> {block.phase}</Link>
              : <><span className="font-mono">{lifecycleScopePath(block)}</span> {block.phase}</>}{" "}
            <span data-status={block.status}>{block.status}</span>{" "}
            {block.registered_by && <span>cleanup of flow <span className="font-mono">{block.registered_by.flow}</span> (call <span className="font-mono">{block.registered_by.call}</span>){" "}</span>}
            {block.phase === "teardown" && <span>{block.cleanup_policy === "required" ? "required" : block.cleanup_policy === "diagnostic_only" ? "diagnostic only" : "policy unknown"}{" "}</span>}
            <span className="text-muted-foreground">({formatDuration(block.duration_ms)})</span>
            {lifecycleFailure(block) && <p className="break-words text-xs text-fail">{lifecycleFailure(block)}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
