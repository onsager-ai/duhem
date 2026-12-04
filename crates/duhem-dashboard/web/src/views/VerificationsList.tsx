import { Inbox } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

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
        <Card className="min-w-0">
          <CardHeader className="px-4">
            <CardTitle id="recorded-verifications" className="text-lg">Recorded verifications</CardTitle>
          </CardHeader>
          <CardContent className="px-4">
            <table className="dashboard-table" aria-labelledby="recorded-verifications">
              <thead>
                <tr>
                  <th scope="col">Verification</th>
                  <th scope="col">Latest verdict</th>
                  <th scope="col">State</th>
                  <th scope="col">Runs</th>
                  <th scope="col">Latest run</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.name} data-selected={item.name === selected.name}>
                    <th scope="row">
                      <Link
                        to={{ search: new URLSearchParams({ verification: item.name }).toString() }}
                        aria-current={item.name === selected.name ? "true" : undefined}
                        className="text-brand hover:underline"
                      >
                        {item.name}
                      </Link>
                    </th>
                    <td><span className="dashboard-cell-label">Latest verdict</span><VerdictBadge verdict={item.latest?.verdict ?? null} /></td>
                    <td><span className="dashboard-cell-label">State</span><StatusBadge status={item.status} /></td>
                    <td><span className="dashboard-cell-label">Runs</span>{item.runs}</td>
                    <td><span className="dashboard-cell-label">Latest run</span>{formatStartedAt(item.latest?.started_at ?? null)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader className="px-4">
            <CardTitle className="break-words text-lg">{selected.name} · Recent runs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 px-4">
            <ul className="divide-y">
              {selected.recentRuns.map((run) => (
                <li key={run.run_id} className="py-2 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      to={`/run/${encodeURIComponent(run.run_id)}`}
                      className="min-w-0 break-words font-medium text-brand hover:underline"
                    >
                      {run.verification} #{run.run_number}
                    </Link>
                    <VerdictBadge verdict={run.verdict} />
                  </div>
                  <p className="mt-1 text-[0.9375rem] text-muted-foreground">
                    <span className="capitalize">{run.status}</span> · {formatStartedAt(run.started_at)}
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
