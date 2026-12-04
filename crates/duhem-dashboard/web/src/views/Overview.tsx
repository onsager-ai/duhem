import { Inbox } from "lucide-react";
import { Link } from "react-router-dom";

import { RecentRunRow } from "@/components/RecentRunRow";
import { PageHeader } from "@/components/layout/PageHeader";
import { CardsSkeleton, EmptyState, ErrorState } from "@/components/states";
import { VerdictTrend } from "@/components/VerdictTrend";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { fetchOverview } from "@/api";
import { usePolledResource } from "@/hooks/use-polled-resource";

export default function Overview() {
  const { data: s, error } = usePolledResource(fetchOverview);

  if (error) return <ErrorState error={error} />;

  if (!s) {
    return (
      <div className="space-y-6">
        <PageHeader title="Overview" />
        <CardsSkeleton />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    );
  }

  const decided = s.pass + s.fail + s.inconclusive;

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
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 [&_dt]:text-[0.9375rem] [&_dt]:text-muted-foreground [&_dd]:-order-1 [&_dd]:text-lg [&_dd]:font-semibold [&_dd]:tabular-nums [&>div]:flex [&>div]:flex-col">
            <div>
              <dt>Pass rate</dt>
              <dd>
                {decided === 0 ? "—" : (
                  <>
                    {Math.round((s.pass / decided) * 100)}%{" "}
                    <span className="ml-1.5 text-[0.9375rem] font-normal text-muted-foreground">
                      {s.pass}/{decided} decided
                    </span>
                  </>
                )}
              </dd>
            </div>
            <div>
              <dt>Failing verifications</dt>
              <dd>{s.failing_verifications}/{s.verifications}</dd>
            </div>
            <div>
              <dt>Running</dt>
              <dd>{s.running}</dd>
            </div>
            <div>
              <dt>Recorded runs</dt>
              <dd>
                {s.total}{" "}
                <span className="ml-1.5 text-[0.9375rem] font-normal text-muted-foreground">
                  {s.verifications} verification{s.verifications === 1 ? "" : "s"}
                </span>
              </dd>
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
            <ul className="divide-y" aria-labelledby="recent-runs">
              {s.recent.map((run) => <RecentRunRow key={run.run_id} run={run} linkVerification />)}
            </ul>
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
