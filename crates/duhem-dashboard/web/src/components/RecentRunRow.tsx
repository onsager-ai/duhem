import { Link } from "react-router-dom";

import type { RunsListEntry } from "@/api";
import { RecordedTooltip } from "@/components/RecordedLine";
import { RecordedTimestamp } from "@/components/RecordedTimestamp";
import { RunNumberLink } from "@/components/RunIdentity";
import { StatusBadge, VerdictBadge } from "@/ui";

export function RecentRunRow({
  run,
  linkVerification = false,
}: {
  run: RunsListEntry;
  linkVerification?: boolean;
}) {
  const name = `${run.verification} #${run.run_number}`;
  return (
    <li className="dashboard-compact-row">
      {linkVerification ? (
        <div className="dashboard-run-links flex min-w-0 items-center gap-1.5">
          <RecordedTooltip text={run.verification}>
            <Link
              to={`/verification/${encodeURIComponent(run.verification)}`}
              className="dashboard-row-link font-medium text-brand hover:underline"
            >
              <span className="truncate">{run.verification}</span>
            </Link>
          </RecordedTooltip>
          <RunNumberLink run={run} className="dashboard-row-link shrink-0 justify-center text-[0.9375rem] text-brand" />
        </div>
      ) : (
        <RecordedTooltip text={name}>
          <Link
            to={`/run/${encodeURIComponent(run.run_id)}`}
            className="dashboard-row-link font-medium text-brand hover:underline"
          >
            <span className="truncate">{name}</span>
          </Link>
        </RecordedTooltip>
      )}
      <VerdictBadge verdict={run.verdict} iconOnly className="shrink-0" />
      <StatusBadge status={run.status} />
      <RecordedTimestamp value={run.started_at} label="Started" className="ml-auto text-muted-foreground" />
    </li>
  );
}
