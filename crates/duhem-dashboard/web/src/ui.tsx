import { CircleCheck, CircleX, Flag } from "lucide-react";

// Small shared presentation helpers.

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { RunStatus, Verdict } from "./api";

// Verdict "family" collapses "inconclusive:<cause>" to "inconclusive".
export function verdictFamily(
  verdict: Verdict | null,
): "pass" | "fail" | "inconclusive" | null {
  if (verdict === null) return null;
  if (verdict === "pass") return "pass";
  if (verdict === "fail") return "fail";
  return "inconclusive";
}

// Legacy class hook — still used by the not-yet-reskinned evidence views
// (sparkline dots, diff rows). The badge itself is now a shadcn Badge.
export function verdictClass(verdict: Verdict | null): string {
  const fam = verdictFamily(verdict);
  return fam ? `verdict-${fam}` : "verdict-none";
}

const verdictIcons = {
  pass: CircleCheck,
  fail: CircleX,
};

export function VerdictBadge({
  verdict,
  className,
  compact = false,
  iconOnly = false,
}: {
  verdict: Verdict | null;
  className?: string;
  compact?: boolean;
  iconOnly?: boolean;
}) {
  if (verdict === null) {
    return (
      <Badge variant="none" className={className}>
        —
      </Badge>
    );
  }
  const family = verdictFamily(verdict);
  const Icon = family === "pass" || family === "fail" ? verdictIcons[family] : null;
  const showIconOnly = iconOnly && Icon !== null;
  return (
    <Badge
      variant={family ?? "none"}
      className={cn(showIconOnly && "px-1.5", className)}
      title={verdict}
    >
      {Icon && <Icon aria-hidden="true" />}
      {family === "inconclusive" && (
        <span aria-hidden="true" className="inline-grid size-3 shrink-0 place-items-center rounded-[3px] border text-[10px] leading-none before:content-['?']" />
      )}
      {showIconOnly ? <span className="sr-only">{verdict}</span> : compact ? family : verdict}
    </Badge>
  );
}

export function StatusBadge({
  status,
  className,
  iconOnlyFinished = false,
}: {
  status: RunStatus;
  className?: string;
  iconOnlyFinished?: boolean;
}) {
  const showFlag = iconOnlyFinished && status === "finished";
  const variant =
    status === "running"
      ? "live"
      : status === "finished"
        ? "none"
        : status === "aborted"
          ? "fail"
          : "inconclusive";
  return (
    <Badge variant={variant} className={cn("gap-1.5", showFlag && "px-1.5", className)} title={showFlag ? "Finished" : undefined}>
      {status === "running" && (
        <span className="size-1.5 rounded-full bg-live motion-safe:animate-pulse" />
      )}
      {showFlag ? <><Flag aria-hidden="true" /><span className="sr-only">{status}</span></> : status}
    </Badge>
  );
}

export function formatStartedAt(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export function formatDuration(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `${ms}ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(s < 10 ? 1 : 0)}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${Math.round(s % 60)}s`;
}

export function isImageArtifact(kind: string, url: string): boolean {
  return (
    kind.toLowerCase().includes("screenshot") || /\.(png|jpe?g)$/i.test(url)
  );
}
