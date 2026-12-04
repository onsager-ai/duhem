import { Popover } from "radix-ui";

import { RecordedTooltip } from "@/components/RecordedLine";
import { cn } from "@/lib/utils";

export function RecordedTimestamp({
  value,
  label,
  className,
}: {
  value: string | Date | null;
  label: string;
  className?: string;
}) {
  const date = value === null ? null : new Date(value);
  const valid = date !== null && !Number.isNaN(date.getTime());
  const short = valid
    ? date.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).replace(", ", " ")
    : String(value || "—");
  const full = valid
    ? date.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      fractionalSecondDigits: 3,
      timeZoneName: "longOffset",
      hourCycle: "h23",
    })
    : short;

  if (!value) return <span className={className}>—</span>;

  return (
    <Popover.Root>
      <RecordedTooltip text={full}>
        <Popover.Trigger
          className={cn(
            "dashboard-row-link min-w-0 cursor-pointer rounded-sm text-start tabular-nums hover:underline",
            className,
          )}
          aria-label={`${short}, ${label.toLowerCase()} timestamp`}
        >
          <time className="truncate" dateTime={valid ? (typeof value === "string" ? value : date.toISOString()) : undefined}>
            {short}
          </time>
        </Popover.Trigger>
      </RecordedTooltip>
      <Popover.Portal>
        <Popover.Content
          aria-label={label}
          sideOffset={4}
          collisionPadding={12}
          className="z-50 max-w-[calc(100vw-1.5rem)] break-words rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md"
        >
          {full}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
