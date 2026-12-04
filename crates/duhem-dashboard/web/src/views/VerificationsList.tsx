import { Inbox } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { RecordedLine, RecordedTooltip } from "@/components/RecordedLine";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, ErrorState } from "@/components/states";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useRunsData } from "@/runs-context";
import { verificationSummaries } from "@/stats";
import { formatStartedAt, StatusBadge, VerdictBadge } from "@/ui";

export default function VerificationsList() {
  const { runs, error } = useRunsData();
  const [search] = useSearchParams();

  if (error) return <ErrorState error={error} />;

  if (!runs) {
    return (
      <div className="space-y-4">
        <PageHeader title="Verifications" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }

  const items = verificationSummaries(runs);
  const selected = items.find((item) => item.name === search.get("verification")) ?? items[0];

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
            <table className="dashboard-table" aria-labelledby="recorded-verifications">
              <thead>
                <tr>
                  <th scope="col">Verification</th>
                  <th scope="col">Latest verdict</th>
                  <th scope="col">State</th>
                  <th scope="col">Runs</th>
                  <th scope="col" className="dashboard-date-column">Latest run</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.name} data-selected={item.name === selected.name}>
                    <th scope="row">
                      <RecordedTooltip text={item.name}>
                        <Link
                          to={{ search: new URLSearchParams({ verification: item.name }).toString() }}
                          aria-current={item.name === selected.name ? "true" : undefined}
                          className="dashboard-row-link text-brand hover:underline"
                        >
                          <span className="truncate">{item.name}</span>
                        </Link>
                      </RecordedTooltip>
                    </th>
                    <td><span className="dashboard-cell-label">Latest verdict</span><VerdictBadge verdict={item.latest?.verdict ?? null} iconOnly /></td>
                    <td><span className="dashboard-cell-label">State</span><StatusBadge status={item.status} iconOnlyFinished /></td>
                    <td><span className="dashboard-cell-label">Runs</span>{item.runs}</td>
                    <td><span className="dashboard-cell-label">Latest run</span>{formatStartedAt(item.latest?.started_at ?? null)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
        <Card className="min-w-0 gap-2 py-3">
          <CardHeader className="px-3">
            <CardTitle className="text-lg">Recent runs</CardTitle>
            <RecordedLine text={selected.name} />
          </CardHeader>
          <CardContent className="space-y-2 px-3">
            <ul className="divide-y">
              {selected.recentRuns.map((run) => (
                <li key={run.run_id} className="py-2 first:pt-0">
                  <div className="flex min-w-0 items-center justify-between gap-2">
                    <RecordedTooltip text={`${run.verification} #${run.run_number}`}>
                      <Link
                        to={`/run/${encodeURIComponent(run.run_id)}`}
                        className="dashboard-row-link min-w-0 font-medium text-brand hover:underline"
                      >
                        <span className="truncate">{run.verification} #{run.run_number}</span>
                      </Link>
                    </RecordedTooltip>
                    <VerdictBadge verdict={run.verdict} iconOnly />
                  </div>
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <StatusBadge status={run.status} iconOnlyFinished />
                    <span>{formatStartedAt(run.started_at)}</span>
                  </p>
                </li>
              ))}
            </ul>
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
