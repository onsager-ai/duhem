import { useCallback } from "react";
import { Inbox } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { RecentRunRow } from "@/components/RecentRunRow";
import { RecordedTimestamp } from "@/components/RecordedTimestamp";
import { RecordedLine, RecordedTooltip } from "@/components/RecordedLine";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, ErrorState } from "@/components/states";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchRecentRuns, fetchVerificationRollups } from "@/api";
import { usePolledResource } from "@/hooks/use-polled-resource";
import { StatusBadge, VerdictBadge } from "@/ui";

export default function VerificationsList() {
  const { data, error } = usePolledResource(fetchVerificationRollups);
  const [search] = useSearchParams();
  const items = data?.filter((item) => item.runs > 0) ?? [];
  const selected = items.find((item) => item.name === search.get("verification")) ?? items[0];
  const name = selected?.name;
  const loadRecent = useCallback(() => fetchRecentRuns(name), [name]);
  const { data: recent, error: recentError } = usePolledResource(name ? loadRecent : null);

  if (error) return <ErrorState error={error} />;

  if (!data) {
    return (
      <div className="space-y-4">
        <PageHeader title="Verifications" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }

  if (!selected) {
    return (
      <div className="space-y-4">
        <PageHeader title="Verifications" />
        <EmptyState
          icon={Inbox}
          title="No verifications yet"
          hint="Verifications appear here once runs are recorded."
        />
      </div>
    );
  }

  const count = items.length === 1 ? "1 verification" : `${items.length} verifications`;
  return (
    <div className="space-y-4">
      <PageHeader
        title="Verifications"
        description={`${count} · latest verdict and run history`}
      />
      <div className="dashboard-with-aside">
        <Card className="min-w-0 gap-2 py-3">
          <CardHeader className="px-3">
            <CardTitle id="recorded-verifications" className="text-lg">Recorded verifications</CardTitle>
          </CardHeader>
          <CardContent className="px-3">
            <ul className="divide-y" aria-labelledby="recorded-verifications">
              {items.map((item) => (
                <li key={item.name} className="dashboard-compact-row" data-selected={item.name === selected.name}>
                  <RecordedTooltip text={item.name}>
                    <Link
                      to={{ search: new URLSearchParams({ verification: item.name }).toString() }}
                      aria-current={item.name === selected.name ? "true" : undefined}
                      className="dashboard-row-link font-medium text-brand hover:underline"
                    >
                      <span className="truncate">{item.name}</span>
                    </Link>
                  </RecordedTooltip>
                  <VerdictBadge verdict={item.verdict} iconOnly className="shrink-0" />
                  {item.status && <StatusBadge status={item.status} />}
                  <span className="shrink-0 text-muted-foreground">{item.runs} {item.runs === 1 ? "run" : "runs"}</span>
                  <RecordedTimestamp
                    value={item.started_at}
                    label="Latest run"
                    className="ml-auto text-muted-foreground"
                  />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card className="min-w-0 gap-2 py-3">
          <CardHeader className="px-3">
            <CardTitle className="text-lg">Recent runs</CardTitle>
            <RecordedLine text={selected.name} />
          </CardHeader>
          <CardContent className="space-y-2 px-3">
            {recentError ? <ErrorState error={recentError} /> : recent ? (
              <ul className="divide-y">
                {recent.map((run) => <RecentRunRow key={run.run_id} run={run} />)}
              </ul>
            ) : <Skeleton className="h-24 rounded-xl" />}
            <Link
              to={`/verification/${encodeURIComponent(selected.name)}`}
              className="inline-flex min-h-11 items-center text-brand hover:underline"
            >
              View verification history
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
