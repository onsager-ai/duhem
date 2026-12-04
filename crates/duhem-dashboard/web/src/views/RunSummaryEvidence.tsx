import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { fetchCheck, type CheckDetail, type RunDetail } from "../api";
import { VerdictBadge, verdictFamily } from "../ui";
import { CheckAssertions, CheckSummary } from "./CheckPage";
import { useVd } from "./definition-context";

export function summaryCheck(run: RunDetail, selection: string | null) {
  const family = verdictFamily(run.verdict);
  if (family !== "pass" && family !== "inconclusive") return undefined;

  const checks = run.criteria.flatMap((criterion) => criterion.checks.map((check) => ({
    criterionId: criterion.id,
    checkId: check.id,
    pair: `${criterion.id}::${check.id}`,
    verdict: check.verdict,
  })));
  return checks.find(({ pair }) => pair === selection)
    ?? checks.find(({ verdict }) => verdict === run.verdict)
    ?? checks.find(({ verdict }) => verdictFamily(verdict) === family);
}

export function SummaryCheckEvidence({
  runId,
  criterionId,
  checkId,
}: {
  runId: string;
  criterionId: string;
  checkId: string;
}) {
  const [detail, setDetail] = useState<CheckDetail | null>(null);
  const [error, setError] = useState(false);
  const vd = useVd();
  useEffect(() => {
    let current = true;
    fetchCheck(runId, criterionId, checkId).then(
      (result) => { if (current) setDetail(result); },
      () => { if (current) setError(true); },
    );
    return () => { current = false; };
  }, [runId, criterionId, checkId]);

  const checkPath = `/run/${encodeURIComponent(runId)}/check/${encodeURIComponent(`${criterionId}::${checkId}`)}`;
  const description = vd?.check(criterionId, checkId)?.description;
  return (
    <section aria-label="Selected check" className="min-w-0 space-y-3">
      <div className="rounded-xl border bg-card p-4">
        <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
          <span className="break-all">{checkId}</span>
          {detail && <VerdictBadge verdict={detail.verdict} compact />}
        </h3>
        {description && <p className="mt-1 text-muted-foreground">{description}</p>}
        {error && <p role="status" className="text-muted-foreground">Check evidence could not be loaded.</p>}
        {!detail && !error && <p className="text-muted-foreground">Loading check evidence…</p>}
        <Link to={checkPath} className="mt-2 inline-flex min-h-11 items-center text-brand hover:underline">
          Inspect recorded evidence
        </Link>
      </div>
      {detail && (
        <div className={detail.verdict === "pass" ? undefined : "check-overview"}>
          {detail.verdict !== "pass" && <CheckSummary detail={detail} />}
          <CheckAssertions detail={detail} assertionHref={(key) => `${checkPath}?assertion=${key}`} />
        </div>
      )}
    </section>
  );
}

export function RecordedOutcomes({ run }: { run: RunDetail }) {
  const vd = useVd();
  return (
    <section className="min-w-0 rounded-xl border bg-card p-4" aria-labelledby="recorded-outcomes">
      <h3 id="recorded-outcomes" className="mb-2 text-lg font-semibold">Recorded outcomes</h3>
      <table className="dashboard-table" aria-labelledby="recorded-outcomes">
        <thead>
          <tr>
            <th scope="col">Criterion</th>
            <th scope="col">Check</th>
            <th scope="col">Verdict</th>
          </tr>
        </thead>
        <tbody>
          {run.criteria.flatMap((criterion) => {
            const description = vd?.criterion(criterion.id)?.description;
            const base = `/run/${encodeURIComponent(run.run_id)}`;
            const criterionCell = (
              <th scope="row">
                <Link to={`${base}/criterion/${encodeURIComponent(criterion.id)}`} className="text-brand hover:underline">
                  {criterion.id}
                </Link>
                {description && <p className="mt-1 font-normal text-muted-foreground">{description}</p>}
              </th>
            );
            if (criterion.checks.length === 0) {
              return (
                <tr key={criterion.id}>
                  {criterionCell}
                  <td><span className="dashboard-cell-label">Check</span>—</td>
                  <td><span className="dashboard-cell-label">Criterion verdict</span><VerdictBadge verdict={criterion.verdict} /></td>
                </tr>
              );
            }
            return criterion.checks.map((check) => {
              const pair = `${criterion.id}::${check.id}`;
              return (
                <tr key={pair}>
                  {criterionCell}
                  <td>
                    <span className="dashboard-cell-label">Check</span>
                    <Link to={`${base}/check/${encodeURIComponent(pair)}`} className="text-brand hover:underline">{check.id}</Link>
                  </td>
                  <td><span className="dashboard-cell-label">Verdict</span><VerdictBadge verdict={check.verdict} /></td>
                </tr>
              );
            });
          })}
        </tbody>
      </table>
    </section>
  );
}
