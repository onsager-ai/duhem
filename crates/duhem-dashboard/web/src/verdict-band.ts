// Pure derivations behind the run header's verdict band (#563). Every
// value here is presentation over the judge's recorded verdicts — the
// band never re-judges; it only names what the run detail already says.

import type { CheckDetail, LifecycleBlock, RunDetail, RunStatus, Verdict } from "./api";
import { compactValue, failureParts } from "./format";
import { lifecycleFailures } from "./lifecycle";
import { verdictFamily } from "./ui";

export type BandTone = "pass" | "fail" | "inconclusive" | "live" | "none";

/** The verdict as a word at display size, and the token that colours it. */
export function verdictWord(
  verdict: Verdict | null,
  status: RunStatus,
): { word: string; tone: BandTone } {
  if (status === "pending") return { word: "Pending", tone: "none" };
  if (status === "running") return { word: "Running", tone: "live" };
  const family = verdictFamily(verdict);
  if (family === "pass") return { word: "Passed", tone: "pass" };
  if (family === "fail") return { word: "Failed", tone: "fail" };
  if (family === "inconclusive") return { word: "Inconclusive", tone: "inconclusive" };
  // No recorded verdict: say why in the run's own lifecycle terms, and
  // keep it monochrome — there is no verdict colour to carry.
  if (status === "aborted") return { word: "Aborted", tone: "none" };
  if (status === "orphaned") return { word: "Orphaned", tone: "none" };
  return { word: "No verdict", tone: "none" };
}

/** Count passing criteria or direct child runs, and surface lifecycle failures
 *  that can overrule a passing body (#694). */
export function criteriaTally(run: Pick<RunDetail, "criteria" | "children" | "lifecycle">) {
  const children = run.children ?? [];
  const outcomes = children.length > 0 ? children : run.criteria;
  const total = outcomes.length;
  const passed = outcomes.filter((outcome) => outcome.verdict === "pass").length;
  const unit = children.length > 0
    ? (total === 1 ? "run" : "runs")
    : (total === 1 ? "criterion" : "criteria");
  const failures = lifecycleFailures(run);
  return {
    count: total ? `${passed}/${total} ${unit}` : "No criteria recorded",
    total,
    lifecycleFailures: [
      countPhrase(failures.setup.length, "setup failed", "setups failed"),
      countPhrase(failures.requiredCleanup.length, "required cleanup failed", "required cleanups failed"),
    ].filter(Boolean).join(" · "),
  };
}

function countPhrase(count: number, one: string, many: string): string {
  if (count === 0) return "";
  return count === 1 ? one : `${count} ${many}`;
}

/** Wall-clock finish: start + recorded duration. Null while running or
 *  when either half is missing. */
export function finishedAt(
  startedAt: string | null,
  durationMs: number | null | undefined,
): Date | null {
  if (!startedAt || durationMs === null || durationMs === undefined) return null;
  const start = Date.parse(startedAt);
  if (Number.isNaN(start)) return null;
  return new Date(start + durationMs);
}

/** The first check the judge recorded as `fail`, in criteria → check
 *  order — the same order the Results tree lists them. */
export function firstFailedCheck(
  run: Pick<RunDetail, "criteria">,
): { criterionId: string; checkId: string } | null {
  for (const criterion of run.criteria) {
    const check = criterion.checks.find((c) => c.verdict === "fail");
    if (check) return { criterionId: criterion.id, checkId: check.id };
  }
  return null;
}

/** The first failed setup or required cleanup block in recorded order —
 *  the first failure to name when no check failed. */
export function firstFailedLifecycle(run: Pick<RunDetail, "lifecycle">): LifecycleBlock | null {
  const failures = lifecycleFailures(run);
  const gating = new Set([...failures.setup, ...failures.requiredCleanup]);
  return (run.lifecycle ?? []).find((block) => gating.has(block)) ?? null;
}

export interface FirstFailure {
  /** The recorded rule, when the assertion carried one. */
  expr?: string;
  /** Display values, each truncated to about 80 characters. */
  expected?: string;
  observed?: string;
  /** A non-comparison detail, shown verbatim (truncated) instead. */
  reason?: string;
  /** The untruncated detail, for a tooltip. */
  full: string;
}

/** The check's first failed assertion as an expected/observed pair,
 *  split by the same `failureParts` the check page renders, then
 *  truncated so the band stays a single legible line. */
export function firstFailedAssertion(detail: CheckDetail): FirstFailure | null {
  // A response without a timeline (a stubbed or foreign payload) names
  // no failure rather than throwing inside the fetch callback.
  const evt = (detail.timeline ?? []).find(
    (e) => e.kind === "assertion_evaluated" && e.state === "fail",
  );
  if (!evt) return null;
  const raw =
    (typeof evt.detail === "string" && evt.detail) ||
    (typeof evt.state === "string" ? evt.state : "no detail recorded");
  const parts = failureParts(raw);
  const expr = typeof evt.expr === "string" && evt.expr ? evt.expr : undefined;
  if (parts.expected !== undefined) {
    return {
      expr,
      expected: compactValue(parts.expected),
      observed: compactValue(parts.observed ?? ""),
      full: raw,
    };
  }
  return { expr, reason: compactValue(parts.reason ?? raw), full: raw };
}
