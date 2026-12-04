import { Inbox } from "lucide-react";
import { Link } from "react-router-dom";

import { RecordedTooltip } from "@/components/RecordedLine";
import { PageHeader } from "@/components/layout/PageHeader";
import { CardsSkeleton, EmptyState, ErrorState } from "@/components/states";
import { VerdictTrend } from "@/components/VerdictTrend";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useRunsData } from "@/runs-context";
import { RunNumberLink } from "@/components/RunIdentity";
import { computeStats } from "@/stats";
import { formatStartedAt, StatusBadge, VerdictBadge } from "@/ui";

export default function Overview() {
  const { runs, error } = useRunsData();

  if (error) return <ErrorState error={error} />;

  if (!runs) {
    return (
      <div className="space-y-6">
        <PageHeader title="Overview" />
        <CardsSkeleton />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    );
  }

  const s = computeStats(runs);

  if (s.total === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Overview" />
        <EmptyState
          icon={Inbox}
          title="No runs yet"
          hint="Run a verification to see health, trends, and evidence here."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Verification health across all recorded runs."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/runs">View all runs</Link>
          </Button>
        }
      />

      <Card className="gap-2 py-3">
        <CardHeader className="px-3">
          <CardTitle className="text-lg">Recorded health</CardTitle>
        </CardHeader>
        <CardContent className="px-3">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 [&_dt]:text-[0.9375rem] [&_dt]:text-muted-foreground [&_dd]:font-semibold">
            <div>
              <dt>Pass rate</dt>
              <dd>{s.passRate === null ? "—" : `${Math.round(s.passRate * 100)}% · ${s.pass} / ${s.pass + s.fail + s.inconclusive} decided`}</dd>
            </div>
            <div>
              <dt>Failing verifications</dt>
              <dd>{s.failingVerifications} / {s.verifications}</dd>
            </div>
            <div>
              <dt>Running runs</dt>
              <dd>{s.running}</dd>
            </div>
            <div>
              <dt>Recorded runs</dt>
              <dd>{s.total} · {s.verifications} verification{s.verifications === 1 ? "" : "s"}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <div className="dashboard-with-aside">
        <Card className="min-w-0 gap-2 py-3">
          <CardHeader className="px-3">
            <CardTitle id="recent-runs" className="text-lg">Recent runs</CardTitle>
          </CardHeader>
          <CardContent className="px-3">
            <table className="dashboard-table" aria-labelledby="recent-runs">
              <thead>
                <tr>
                  <th scope="col">Run</th>
                  <th scope="col">Verdict</th>
                  <th scope="col">State</th>
                  <th scope="col" className="dashboard-date-column">Started</th>
                </tr>
              </thead>
              <tbody>
                {s.recent.map((run) => (
                  <tr key={run.run_id}>
                    <th scope="row">
                      <div className="flex min-w-0 items-center gap-2">
                      <RecordedTooltip text={run.verification}>
                        <Link
                          to={`/verification/${encodeURIComponent(run.verification)}`}
                          className="dashboard-row-link text-brand hover:underline"
                        >
                          <span className="truncate">{run.verification}</span>
                        </Link>
                      </RecordedTooltip>
                      <RunNumberLink run={run} className="dashboard-row-link shrink-0 text-[0.9375rem] text-brand" />
                      </div>
                    </th>
                    <td><span className="dashboard-cell-label">Verdict</span><VerdictBadge verdict={run.verdict} iconOnly /></td>
                    <td><span className="dashboard-cell-label">State</span><StatusBadge status={run.status} iconOnlyFinished /></td>
                    <td><span className="dashboard-cell-label">Started</span>{formatStartedAt(run.started_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
        <Card className="min-w-0 gap-2 py-3">
          <CardHeader className="px-3">
            <CardTitle className="text-lg">Recent trend</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 px-4">
            <VerdictTrend trend={s.trend} className="gap-1 [&>span]:h-2 [&>span]:flex-1" />
            <dl className="mt-1 space-y-1.5">
              <TrendRow tone="bg-pass" label="Pass" value={s.pass} />
              <TrendRow tone="bg-fail" label="Fail" value={s.fail} />
              <TrendRow tone="bg-inconclusive" label="Inconclusive" value={s.inconclusive} />
            </dl>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function TrendRow({
  tone,
  label,
  value,
}: {
  tone: string;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className={cn("size-2.5 rounded-full", tone)} />
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="ml-auto font-medium tabular-nums">{value}</dd>
    </div>
  );
}
