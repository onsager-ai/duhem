import type { ComponentType } from "react";
import { CircleCheckBig, Inbox, ListChecks, Radio, TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";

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

function StatCard({
  label,
  value,
  hint,
  tone,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: string;
  icon: ComponentType<{ className?: string }>;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-1">
        <div className="flex items-center justify-between">
          <span className="text-[0.9375rem] font-medium text-muted-foreground">
            {label}
          </span>
          <Icon className="size-4 text-muted-foreground/70" />
        </div>
        <div className={cn("text-3xl font-semibold tabular-nums", tone)}>
          {value}
        </div>
        {hint && <div className="text-[0.9375rem] text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  );
}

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

      <div className="grid sm:grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          label="Pass rate"
          value={s.passRate === null ? "—" : `${Math.round(s.passRate * 100)}%`}
          hint={`${s.pass}/${s.pass + s.fail + s.inconclusive} decided`}
          tone="text-pass"
          icon={CircleCheckBig}
        />
        <StatCard
          label="Failing verifications"
          value={s.failingVerifications}
          hint={`of ${s.verifications} total`}
          tone={s.failingVerifications > 0 ? "text-fail" : undefined}
          icon={TriangleAlert}
        />
        <StatCard
          label="Running runs"
          value={s.running}
          hint="in progress"
          tone={s.running > 0 ? "text-live" : undefined}
          icon={Radio}
        />
        <StatCard
          label="Total runs"
          value={s.total}
          hint={`${s.verifications} verification${s.verifications === 1 ? "" : "s"}`}
          icon={ListChecks}
        />
      </div>

      <div className="dashboard-with-aside">
        <Card className="min-w-0">
          <CardHeader className="px-4">
            <CardTitle id="recent-runs" className="text-lg">Recent runs</CardTitle>
          </CardHeader>
          <CardContent className="px-4">
            <table className="dashboard-table" aria-labelledby="recent-runs">
              <thead>
                <tr>
                  <th scope="col">Run</th>
                  <th scope="col">Verdict</th>
                  <th scope="col">State</th>
                  <th scope="col">Started</th>
                </tr>
              </thead>
              <tbody>
                {s.recent.map((run) => (
                  <tr key={run.run_id}>
                    <th scope="row">
                      <Link
                        to={`/verification/${encodeURIComponent(run.verification)}`}
                        className="mr-2 text-brand hover:underline"
                      >
                        {run.verification}
                      </Link>
                      <RunNumberLink run={run} className="text-[0.9375rem] text-brand" />
                    </th>
                    <td><span className="dashboard-cell-label">Verdict</span><VerdictBadge verdict={run.verdict} /></td>
                    <td><span className="dashboard-cell-label">State</span><StatusBadge status={run.status} /></td>
                    <td><span className="dashboard-cell-label">Started</span>{formatStartedAt(run.started_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader className="px-4">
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
