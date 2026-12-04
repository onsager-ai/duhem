// The run report's shared workspace (#323): compact sticky run context,
// horizontal Summary / Results / Definition tabs, and a flat split view
// inside Results. The criteria → checks rail is deliberately scoped to
// Results; Summary and Definition get the full content width.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronRight,
  CircleCheck,
  CircleX,
  Layers,
  UserRound,
  ChevronsDownUp,
  ChevronsUpDown,
  FileText,
  LayoutList,
  ListChecks,
  PanelLeft,
} from "lucide-react";
import {
  Link,
  Outlet,
  useMatch,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  fetchCheck,
  fetchFailure,
  fetchRun,
  liveUrl,
  type CheckDetail,
  type LifecycleBlock,
  type RunDetail,
  type TraceEvent,
} from "../api";
import { carryFetched, foldRun } from "../fold";
import { assertionKey, isExplicitAssertion, deliveryLayerLabel, groupTimeline, stepStatus } from "../format";
import { groupLoops, stepNavigation } from "../step-presentation";
import { LoopGroup } from "../components/LoopGroup";
import { RecordedLine, RecordedTooltip } from "../components/RecordedLine";
import { RecordedTimestamp } from "../components/RecordedTimestamp";
import { RailSplitter } from "../components/RailSplitter";
import { LifecycleRailRow } from "../components/LifecycleRailRow";
import {
  lifecycleAtCheck,
  lifecycleAtCriterion,
  lifecycleFailure,
  lifecycleFailures,
  lifecycleHref,
  lifecycleKey,
  lifecycleScopePath,
  lifecycleTarget,
} from "../lifecycle";
import { useRailWidth } from "../hooks/use-rail-width";
import { flowOrigin } from "../definition";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  buildSuiteTree,
  countSuiteStatuses,
  filterSuiteTree,
  SUITE_STATUSES,
  type SuiteCriterionNode,
  type SuiteStatus,
} from "../suite-tree";
import { StatusBadge, VerdictBadge, formatDuration } from "../ui";
import { CiContext } from "../components/CiContext";
import { VerdictMark } from "../components/brand/VerdictMark";
import { CopyRunId, runNumberLabel } from "../components/RunIdentity";
import { DefinitionProvider, useVd } from "./definition-context";
import { publishRunBreadcrumbDetail } from "../run-breadcrumb";
import {
  criteriaTally,
  finishedAt,
  firstFailedAssertion,
  firstFailedCheck,
  firstFailedLifecycle,
  verdictWord,
  type BandTone,
  type FirstFailure,
} from "../verdict-band";

export type ConnectionState = "connected" | "reconnecting" | "disconnected";

// Subscribe to a run: lifecycle comes from recorded detail. Connection
// is viewer-local SSE state and never enters the API/static-export shape.
export function useRun(runId: string): {
  run: RunDetail | null;
  error: string | null;
  connection: ConnectionState;
} {
  const [run, setRun] = useState<RunDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connection, setConnection] =
    useState<ConnectionState>("disconnected");

  useEffect(() => {
    let source: EventSource | null = null;
    let cancelled = false;
    const events: TraceEvent[] = [];
    let refreshVersion = 0;
    let shardTimer: ReturnType<typeof setInterval> | null = null;

    setRun(null);
    setError(null);
    setConnection("disconnected");
    fetchRun(runId).then((detail) => {
      if (cancelled) return;
      setRun(detail);
      // The fetched detail stays authoritative for everything the fold
      // cannot see — notably `has_definition`, which gates the whole
      // description overlay (#491).
      let fetched = detail;
      if (detail.shards) {
        shardTimer = setInterval(() => {
          fetchRun(runId).then((updated) => {
            if (!cancelled) setRun(updated);
          }, (e) => !cancelled && setError(String(e)));
        }, 5000);
        return;
      }
      if (detail.status !== "running") return;
      // Replay-then-follow: the SSE stream re-sends the whole trace,
      // so folding from scratch is gap- and dupe-free by contract.
      setConnection("reconnecting");
      source = new EventSource(liveUrl(runId));
      source.onopen = () => !cancelled && setConnection("connected");
      source.addEventListener("trace", (msg) => {
        const evt = JSON.parse((msg as MessageEvent).data) as TraceEvent;
        events.push(evt);
        setRun(carryFetched(foldRun(runId, events), fetched));
        const terminal = evt.kind === "run_finished" || evt.kind === "run_aborted";
        if (terminal) {
          source?.close();
          setConnection("disconnected");
        }
        if (terminal || evt.kind === "native_run_finished") {
          const version = ++refreshVersion;
          fetchRun(runId).then((d) => {
            if (!cancelled && version === refreshVersion) {
              fetched = d;
              setRun(terminal ? d : carryFetched(foldRun(runId, events), fetched));
            }
          }, () => {});
        }
      });
      source.onerror = () => !cancelled && setConnection("reconnecting");
    }, (e) => setError(String(e)));

    return () => {
      cancelled = true;
      if (shardTimer !== null) clearInterval(shardTimer);
      source?.close();
    };
  }, [runId]);

  return { run, error, connection };
}

function checkHref(runId: string, criterionId: string, checkId: string): string {
  return `/run/${encodeURIComponent(runId)}/check/${encodeURIComponent(
    `${criterionId}::${checkId}`,
  )}`;
}

function resultsHref(run: RunDetail): string {
  const criterion =
    run.criteria.find((item) => item.verdict !== "pass") ??
    run.criteria[0];
  if (!criterion) {
    if (run.lifecycle?.[0]) return lifecycleHref(run.run_id, run.lifecycle[0]);
    if (run.children?.[0]) return `/run/${encodeURIComponent(run.children[0].run_id)}`;
    return `/run/${encodeURIComponent(run.run_id)}/results`;
  }
  const check =
    criterion.checks.find((item) => item.verdict !== "pass") ??
    criterion.checks[0];
  return check
    ? checkHref(run.run_id, criterion.id, check.id)
    : criterionHref(run.run_id, criterion.id);
}

function criterionHref(runId: string, criterionId: string): string {
  return `/run/${encodeURIComponent(runId)}/criterion/${encodeURIComponent(criterionId)}`;
}

// One criterion group in the rail: a collapse toggle + its check links.
// Criteria are expanded by default so the whole run is legible at a
// glance (and every check link is in the DOM without interaction).
function TreeGroup({
  runId,
  group,
  lifecycle,
  activeLifecycle,
  activePair,
  activeCriterion,
  activeStep,
  summarySelection,
  collapsed,
  onToggle,
}: {
  runId: string;
  group: SuiteCriterionNode;
  lifecycle: LifecycleBlock[];
  activeLifecycle?: string;
  activePair?: string;
  activeCriterion?: string;
  activeStep?: string;
  summarySelection: boolean;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const criterion = useMemo(
    () => ({
      ...group.criterion,
      checks: group.checks.map((node) => node.check),
    }),
    [group.checks, group.criterion],
  );
  const { contextOnly } = group;
  const hasChildren = criterion.checks.length > 0 || lifecycle.some((block) => lifecycleAtCriterion(block, criterion.id));
  const open = hasChildren && !collapsed;
  const vd = useVd();
  const [search] = useSearchParams();
  const selectedLifecycle = activeLifecycle ?? search.get("lifecycle");
  const navigate = useNavigate();
  const critDesc = vd?.criterion(criterion.id)?.description;
  const active = activeCriterion === criterion.id;
  const [activeCheck, setActiveCheck] = useState<CheckDetail | null>(null);
  useEffect(() => {
    const pair = criterion.checks.find(
      (check) => activePair === `${criterion.id}::${check.id}`,
    );
    if (!pair || summarySelection) {
      setActiveCheck(null);
      return;
    }
    let live = true;
    fetchCheck(runId, criterion.id, pair.id).then(
      (detail) => live && setActiveCheck(detail),
      () => live && setActiveCheck(null),
    );
    return () => {
      live = false;
    };
  }, [activePair, criterion.checks, criterion.id, runId, summarySelection]);
  return (
    <div className={summarySelection ? undefined : "md:-mb-14"} data-filter-context={contextOnly ? "true" : undefined}>
      <div
        className="criterion-tree-parent flex min-w-0 items-start gap-0.5 md:sticky md:top-0 md:z-10 md:bg-background/95 md:backdrop-blur"
        data-testid="criterion-parent"
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-label={`${open ? "Collapse" : "Expand"} ${criterion.id}`}
            className="flex size-11 shrink-0 md:size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
          >
            <ChevronRight
              className={cn(
                "size-3.5 transition-transform",
                open && "rotate-90",
              )}
            />
          </button>
        ) : (
          <span className="size-11 shrink-0 md:size-6" aria-hidden="true" />
        )}
        <div className="tree-row-label">
          <RecordedTooltip text={criterion.id}>
            <Link
              to={criterionHref(runId, criterion.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 min-w-0 items-center gap-1.5 rounded-md px-1.5 text-sm font-medium md:min-h-7 transition-colors",
                active
                  ? "bg-accent text-accent-foreground"
                  : "text-foreground hover:bg-accent/60",
              )}
            >
              <span className="min-w-0 flex-1 truncate">{criterion.id}</span>
              <VerdictBadge verdict={criterion.verdict} compact iconOnly />
            </Link>
          </RecordedTooltip>
          {critDesc && <RecordedLine text={critDesc} />}
        </div>
      </div>
      {open && (
        <div
          className="ml-5 space-y-0.5 border-l pl-2 pt-0.5 md:ml-6"
          data-testid="check-children"
        >
          {lifecycle.filter((block) => block.phase === "setup" && lifecycleAtCriterion(block, criterion.id)).map((block) => (
            <LifecycleRailRow key={lifecycleKey(block)} runId={runId} block={block} active={selectedLifecycle === lifecycleKey(block)} />
          ))}
          {criterion.checks.map((chk) => {
            const active = activePair === `${criterion.id}::${chk.id}`;
            const chkDesc = vd?.check(criterion.id, chk.id)?.description;
            const steps = active && activeCheck
              ? groupTimeline(activeCheck.timeline).filter((node) => node.kind === "step")
              : [];
            const assertions = active && activeCheck
              ? activeCheck.timeline.filter(isExplicitAssertion) : [];
            const renderStep = (node: (typeof steps)[number]) => {
              if (node.kind !== "step") return null;
              const started = node.events[0];
              const flow = flowOrigin(started.flow);
              const { key, label } = stepNavigation(node, vd, criterion.id, chk.id);
              const stepSearch = new URLSearchParams(search);
              stepSearch.delete("lifecycle");
              stepSearch.delete("assertion");
              stepSearch.set("step", key);
              const status = stepStatus(node);
              const layer = deliveryLayerLabel(started.layer);
              const verdict =
                status.tone === "ok"
                  ? "pass"
                  : status.tone === "fail"
                    ? "fail"
                    : status.tone === "inconclusive"
                      ? "inconclusive:step"
                      : null;
              const moveByKeyboard = (direction: number) => {
                const current = steps.findIndex(
                  (candidate) => candidate.key === node.key,
                );
                const target = steps[current + direction];
                if (target?.kind !== "step") return;
                const targetKey = stepNavigation(target, vd, criterion.id, chk.id).key;
                const targetSearch = new URLSearchParams(search);
                targetSearch.delete("lifecycle");
                targetSearch.delete("assertion");
                targetSearch.set("step", targetKey);
                navigate({
                  pathname: checkHref(runId, criterion.id, chk.id),
                  search: `?${targetSearch.toString()}`,
                });
              };
              return (
                <RecordedTooltip key={node.key} text={[label, layer, started.session].filter(Boolean).join(" · ")}>
                  <Link
                    data-flow-invocation={flow?.invocation}
                    data-flow-name={flow?.name}
                    to={{
                      pathname: checkHref(runId, criterion.id, chk.id),
                      search: `?${stepSearch.toString()}`,
                    }}
                    aria-label={label}
                    aria-current={activeStep === key ? "step" : undefined}
                    onKeyDown={(event) => {
                      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                      event.preventDefault();
                      moveByKeyboard(event.key === "ArrowDown" ? 1 : -1);
                    }}
                    className={cn(
                      "flex min-h-11 min-w-0 items-center gap-1.5 rounded px-1.5 text-sm md:min-h-7",
                      activeStep === key
                        ? "bg-accent font-medium text-accent-foreground"
                        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    {typeof started.session === "string" && (
                      <Badge variant="ghost" className="max-w-20 px-0.5" data-testid="step-session">
                        <UserRound aria-hidden="true" /><span className="truncate">{started.session}</span>
                      </Badge>
                    )}
                    {layer && (
                      <Badge
                        variant="ghost"
                        className="px-0.5 font-mono"
                        data-testid="step-layer"
                      >
                        <Layers aria-hidden="true" />{layer}
                      </Badge>
                    )}
                    <VerdictBadge verdict={verdict} compact iconOnly />
                  </Link>
                </RecordedTooltip>
              );
            };
            return (
              <div key={chk.id}>
              <div className="tree-row-label">
                <RecordedTooltip text={chk.id}>
                  <Link
                    to={summarySelection
                      ? { search: new URLSearchParams({ check: `${criterion.id}::${chk.id}` }).toString() }
                      : checkHref(runId, criterion.id, chk.id)}
                    // The accessible name must be exactly the check id — the
                    // self-verification VD locates `role: link, name: <id>`.
                    aria-label={chk.id}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-1.5 rounded-md px-1.5 text-sm transition-colors md:min-h-7",
                      active
                        ? "bg-accent font-medium text-accent-foreground"
                        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{chk.id}</span>
                    <VerdictBadge verdict={chk.verdict} compact iconOnly />
                  </Link>
                </RecordedTooltip>
                {chkDesc && <RecordedLine text={chkDesc} />}
              </div>
              {lifecycle.some((block) => block.phase === "setup" && lifecycleAtCheck(block, criterion.id, chk.id)) && (
                <div className="ml-3 border-l pl-2">
                  {lifecycle.filter((block) => block.phase === "setup" && lifecycleAtCheck(block, criterion.id, chk.id)).map((block) => (
                    <LifecycleRailRow key={lifecycleKey(block)} runId={runId} block={block}
                      checkPath={checkHref(runId, criterion.id, chk.id)}
                      active={active && selectedLifecycle === lifecycleKey(block)} />
                  ))}
                </div>
              )}
              {active && steps.length > 0 && (
                <div className="ml-3 border-l pl-2" data-testid="step-children">
                  {groupLoops(steps).map((node) => node.kind === "loop"
                    ? <LoopGroup key={node.key} group={node} rail
                        selectedKey={steps.find((step) => stepNavigation(step, vd, criterion.id, chk.id).key === activeStep)?.key}
                        renderStep={renderStep} />
                    : node.kind === "step" ? renderStep(node) : null)}
                </div>
              )}
              {assertions.length > 0 && (
                <div className="ml-3 border-l pl-2" data-testid="assertion-children">
                  {assertions.map((evt) => {
                    const key = assertionKey(evt);
                    const label = `Assertion ${Number(evt.assertion_index) + 1}${typeof evt.iteration === "number" ? ` (iteration ${evt.iteration + 1})` : ""}`;
                    const assertionSearch = new URLSearchParams(search);
                    assertionSearch.delete("lifecycle");
                    assertionSearch.delete("step");
                    assertionSearch.set("assertion", key);
                    assertionSearch.delete("view");
                    return <Link key={key} data-testid="assertion-rail-row"
                      to={{ pathname: checkHref(runId, criterion.id, chk.id), search: `?${assertionSearch}` }}
                      aria-label={label} title={typeof evt.expr === "string" ? evt.expr : label}
                      aria-current={new URLSearchParams(search).get("assertion") === key ? "step" : undefined}
                      className={cn("flex min-w-0 items-center gap-2 rounded px-2 py-1 text-xs",
                        new URLSearchParams(search).get("assertion") === key ? "bg-accent font-medium" : "text-muted-foreground hover:bg-accent/60")}>
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                      <VerdictBadge verdict={typeof evt.state === "string" ? evt.state : null} compact />
                    </Link>;
                  })}
                </div>
              )}
              {lifecycle.some((block) => block.phase === "teardown" && lifecycleAtCheck(block, criterion.id, chk.id)) && (
                <div className="ml-3 border-l pl-2">
                  {lifecycle.filter((block) => block.phase === "teardown" && lifecycleAtCheck(block, criterion.id, chk.id)).map((block) => (
                    <LifecycleRailRow key={lifecycleKey(block)} runId={runId} block={block}
                      checkPath={checkHref(runId, criterion.id, chk.id)}
                      active={active && selectedLifecycle === lifecycleKey(block)} />
                  ))}
                </div>
              )}
              </div>
            );
          })}
          {lifecycle.filter((block) => block.phase === "teardown" && lifecycleAtCriterion(block, criterion.id)).map((block) => (
            <LifecycleRailRow key={lifecycleKey(block)} runId={runId} block={block} active={selectedLifecycle === lifecycleKey(block)} />
          ))}
        </div>
      )}
      {/* Preserve the sticky runway the filter row supplied before it moved
          outside the scroller; the parent margin cancels visible spacing. */}
      <div className="criterion-sticky-runway hidden h-14 md:block" aria-hidden="true" />
    </div>
  );
}

// The Results-only tree rail. Top-level tabs own Summary and Definition,
// so this nav can express one hierarchy clearly: criteria → checks.
export function RunTree({
  run,
  activeLifecycle,
  activePair,
  activeCriterion,
  activeStep,
  summarySelection = false,
}: {
  run: RunDetail;
  activeLifecycle?: string;
  activePair?: string;
  activeCriterion?: string;
  activeStep?: string;
  summarySelection?: boolean;
}) {
  const [activeStatuses, setActiveStatuses] = useState<Set<SuiteStatus>>(
    () => new Set(),
  );
  const tree = useMemo(() => buildSuiteTree(run.criteria), [run.criteria]);
  const counts = useMemo(() => countSuiteStatuses(tree), [tree]);
  const filtered = useMemo(
    () => filterSuiteTree(tree, activeStatuses),
    [activeStatuses, tree],
  );
  const toggleStatus = (status: SuiteStatus) => {
    setActiveStatuses((current) => {
      const next = new Set(current);
      if (next.has(status)) next.delete(status);
      else next.add(status);
      return next;
    });
  };
  // Collapsed criterion ids; every group starts open. Held here, not per
  // group, so expand-all / collapse-all can reach every group at once.
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const toggleGroup = (id: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  // The chips count checks only. A failed required cleanup fails the run
  // while every check passes, so name it here rather than let `fail 0`
  // read as all-clear.
  const cleanupFailures = lifecycleFailures(run).requiredCleanup;
  return (
    <>
      <div className="border-b py-2 pr-3">
        <div className="flex items-start gap-1.5">
          <div
            role="group"
            aria-label="Filter suites by status"
            data-testid="suite-filter"
            className="flex min-w-0 flex-1 flex-wrap gap-1.5"
          >
            {SUITE_STATUSES.map((status) => {
              const active = activeStatuses.has(status);
              return (
                <Button
                  key={status}
                  type="button"
                  size="sm"
                  variant={active ? "secondary" : "outline"}
                  className="h-11 rounded-full px-2 capitalize md:h-7"
                  aria-pressed={active}
                  aria-label={`${status}, ${counts[status]} check${counts[status] === 1 ? "" : "s"}`}
                  data-testid={`suite-filter-${status}`}
                  onClick={() => toggleStatus(status)}
                >
                  {status === "pass" ? <CircleCheck aria-hidden="true" /> :
                    status === "fail" ? <CircleX aria-hidden="true" /> : status}
                  <Badge variant={status} className="min-w-5 px-1 tabular-nums">
                    {counts[status]}
                  </Badge>
                </Button>
              );
            })}
          </div>
          {tree.length > 0 && (
            <div className="flex shrink-0 gap-0.5">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-11 md:size-7"
                aria-label="Expand all criteria"
                title="Expand all criteria"
                onClick={() => setCollapsed(new Set())}
              >
                <ChevronsUpDown className="size-3.5" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-11 md:size-7"
                aria-label="Collapse all criteria"
                title="Collapse all criteria"
                onClick={() => setCollapsed(new Set(tree.map((group) => group.criterion.id)))}
              >
                <ChevronsDownUp className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
        {cleanupFailures.length > 0 && (
          <p data-testid="suite-filter-cleanup" className="mt-1.5 text-xs text-fail">
            {cleanupFailures.length === 1
              ? "Required cleanup failed: "
              : `${cleanupFailures.length} required cleanups failed: `}
            {cleanupFailures.map((block, index) => (
              <span key={lifecycleKey(block)}>
                {index > 0 && ", "}
                <Link to={lifecycleTarget(run, block)} className="font-mono hover:underline">
                  {lifecycleScopePath(block)}
                </Link>
              </span>
            ))}
          </p>
        )}
      </div>
      <nav
        aria-label="criteria and checks"
        data-testid="run-tree"
        className="run-results-rail run-results-nav min-w-0 max-w-full space-y-0.5 overflow-x-hidden pb-6 pr-3 supports-[overflow:clip]:overflow-x-clip md:min-h-0 md:overflow-y-auto"
      >
        {(run.lifecycle ?? []).filter((block) => block.scope.length === 0 && block.phase === "setup").map((block) => (
          <LifecycleRailRow key={lifecycleKey(block)} runId={run.run_id} block={block} active={activeLifecycle === lifecycleKey(block)} />
        ))}
        {filtered.map((group) => (
          <TreeGroup
            key={group.criterion.id}
            runId={run.run_id}
            group={group}
            lifecycle={run.lifecycle ?? []}
            activeLifecycle={activeLifecycle}
            activePair={activePair}
            activeCriterion={activeCriterion}
            activeStep={activeStep}
            summarySelection={summarySelection}
            collapsed={collapsed.has(group.criterion.id)}
            onToggle={() => toggleGroup(group.criterion.id)}
          />
        ))}
        {(run.lifecycle ?? []).filter((block) => block.scope.length === 0 && block.phase === "teardown").map((block) => (
          <LifecycleRailRow key={lifecycleKey(block)} runId={run.run_id} block={block} active={activeLifecycle === lifecycleKey(block)} />
        ))}
        {filtered.length === 0 && (
          <p className="px-2 py-3 text-xs text-muted-foreground">
            No suite nodes match the selected statuses.
          </p>
        )}
      </nav>
    </>
  );
}

type RunTab = "summary" | "results" | "definition";

function RunTabs({ run, active }: { run: RunDetail; active: RunTab }) {
  const tabs = [
    {
      id: "summary" as const,
      label: "Summary",
      icon: LayoutList,
      to: `/run/${encodeURIComponent(run.run_id)}`,
      enabled: true,
    },
    {
      id: "results" as const,
      label: "Results",
      icon: ListChecks,
      to: resultsHref(run),
      enabled: run.criteria.length > 0 || (run.lifecycle?.length ?? 0) > 0,
    },
    {
      id: "definition" as const,
      label: "Definition",
      icon: FileText,
      to: `/run/${encodeURIComponent(run.run_id)}/definition`,
      enabled: run.has_definition,
    },
  ];
  return (
    <nav
      aria-label="run detail views"
      className="run-tabs flex min-w-0 flex-wrap gap-x-4"
      role="tablist"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const selected = active === tab.id;
        return tab.enabled ? (
          <Link
            key={tab.id}
            to={tab.to}
            role="tab"
            aria-selected={selected}
            aria-current={selected ? "page" : undefined}
            className={cn(
              "relative inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap border-b-2 px-0.5 text-sm font-medium transition-colors",
              selected
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            {tab.label}
          </Link>
        ) : (
          <span
            key={tab.id}
            role="tab"
            aria-selected="false"
            aria-disabled="true"
            tabIndex={0}
            className="inline-flex min-h-11 items-center gap-1.5 border-b-2 border-transparent px-0.5 text-sm text-muted-foreground/50"
          >
            <Icon className="size-3.5" aria-hidden="true" />
            {tab.label}
          </span>
        );
      })}
    </nav>
  );
}

// Verdict colour only where it carries meaning (brand Appendix B): the
// verdict word. Every token clears WCAG AA on `--background` in both
// themes (light ≥ 5.3:1, dark ≥ 6.8:1). A run with no verdict stays ink.
const TONE_TEXT: Record<BandTone, string> = {
  pass: "text-pass",
  fail: "text-fail",
  inconclusive: "text-inconclusive",
  live: "text-live",
  none: "text-foreground",
};

// The first failure target comes from the tree envelope on parents and
// from the run's recorded check order on leaves. Leaf assertion detail is
// fetched from the check endpoint; parent targets link to that same page.
// With no failed check, a failed setup or required cleanup is the first
// failure (#694): its link and detail come from the recorded block.
type BandFailure =
  | { kind: "check"; runId: string; criterionId: string; checkId: string; failure: FirstFailure | null }
  | { kind: "lifecycle"; to: string; label: string; detail?: string };

function useFirstFailure(run: RunDetail): BandFailure | null {
  const target = useMemo(() => firstFailedCheck(run), [run]);
  const [failure, setFailure] = useState<FirstFailure | null>(null);
  const [treeFailure, setTreeFailure] = useState<{
    runId: string;
    criterionId: string;
    checkId: string;
  } | null>(null);
  const parentRun = (run.children?.length ?? 0) > 0;
  useEffect(() => {
    let live = true;
    setFailure(null);
    setTreeFailure(null);
    if (parentRun) {
      fetchFailure(run.run_id)
        .then((envelope) => {
          const first = envelope.failing[0];
          if (live && first?.run_id) {
            setTreeFailure({
              runId: first.run_id,
              criterionId: first.criterion_id,
              checkId: first.check_id,
            });
          }
        })
        .catch(() => {});
    } else if (target) {
      fetchCheck(run.run_id, target.criterionId, target.checkId)
        .then((detail) => live && setFailure(firstFailedAssertion(detail)))
        .catch(() => {});
    }
    return () => {
      live = false;
    };
  }, [run.run_id, parentRun, target?.criterionId, target?.checkId]);
  if (parentRun) {
    return treeFailure ? { kind: "check", ...treeFailure, failure: null } : null;
  }
  if (target) {
    return { kind: "check", runId: run.run_id, criterionId: target.criterionId, checkId: target.checkId, failure };
  }
  const block = firstFailedLifecycle(run);
  if (!block) return null;
  const policy = block.phase === "setup" ? "setup" : "required cleanup";
  return {
    kind: "lifecycle",
    to: lifecycleTarget(run, block),
    label: `${lifecycleScopePath(block)} ${policy}`,
    detail: lifecycleFailure(block),
  };
}

// Keep the run identity and its metadata in separate lines so the latter
// stays together even when a long verification name wraps.
export function VerdictBand({
  run,
  connection,
  showFirstFailure = true,
}: {
  run: RunDetail;
  connection: ConnectionState;
  showFirstFailure?: boolean;
}) {
  const { word, tone } = verdictWord(run.verdict, run.status);
  const cause =
    run.status !== "running" && run.verdict?.startsWith("inconclusive:")
      ? run.verdict.slice("inconclusive:".length)
      : null;
  const finish = run.status === "running" ? null : finishedAt(run.started_at, run.duration_ms);
  const finishIsValid = finish !== null && !Number.isNaN(finish.getTime());
  const startIsValid = run.started_at !== null && !Number.isNaN(Date.parse(run.started_at));
  const stamp = finishIsValid ? finish : startIsValid ? run.started_at : null;
  const tally = criteriaTally(run);
  return (
    <div data-testid="verdict-band" className="min-w-0">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
        {/* Appendix B verdict mark; aria-hidden — the verdict word beside
            it announces the verdict as text. */}
        <VerdictMark verdict={run.verdict} status={run.status} className="size-5 shrink-0" />
        {/* The verdict word stays inside this heading: the
            self-verification VD locates `{role: heading, text: pass}`. */}
        <h2 className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-xl font-semibold tracking-tight">
          <span data-testid="verdict-word" data-tone={tone} className={TONE_TEXT[tone]}>
            {word}
          </span>
          {cause && (
            <span className="font-mono text-xs font-normal text-muted-foreground" title={run.verdict ?? undefined}>
              {cause}
            </span>
          )}
          <span className="min-w-0 break-all text-xl font-medium text-foreground">
            {run.verification}
          </span>
          <span
            data-testid="run-number"
            className="font-mono text-xs font-normal tabular-nums text-muted-foreground"
            title={run.run_id}
          >
            {runNumberLabel(run)}
          </span>
        </h2>
        <CopyRunId runId={run.run_id} className="pointer-coarse:size-11" />
        {["aborted", "orphaned"].includes(run.status) && run.verdict !== null && <StatusBadge status={run.status} />}
        <CiContext branch={run.branch} pr={run.pr} ci_url={run.ci_url} />
        {run.status === "running" && (
          <span className="text-xs text-muted-foreground">{connection}</span>
        )}
      </div>
      <div
        data-testid="verdict-summary"
        className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[0.9375rem] text-muted-foreground"
      >
        <span className="font-medium text-foreground">
          {tally.count}{tally.total > 0 && <span className="sr-only"> passed</span>}
        </span>
        {run.status !== "running" && run.duration_ms != null && (
          <>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              <span className="sr-only">Duration </span>{formatDuration(run.duration_ms)}
            </span>
          </>
        )}
        {stamp && (
          <>
            <span aria-hidden="true">·</span>
            <span className="min-w-0" data-testid="verdict-time">
              <RecordedTimestamp value={stamp} label={finishIsValid ? "Finished" : "Started"} />
            </span>
          </>
        )}
      </div>
      {tally.lifecycleFailures && (
        <p className="text-[0.9375rem] text-muted-foreground">{tally.lifecycleFailures}</p>
      )}
      {showFirstFailure && <FirstFailureLink run={run} />}
    </div>
  );
}

export function FirstFailureLink({ run }: { run: RunDetail }) {
  const first = useFirstFailure(run);
  return (
    <>
      {first?.kind === "check" && (
        <Link
          to={checkHref(first.runId, first.criterionId, first.checkId)}
          data-testid="first-failure"
          // Not the bare check id: the Results tree's check link is
          // named exactly `chk.id`, and VDs click `{role: link, name:
          // <id>}`. The name is the visible text's opening words, so
          // Label in Name (WCAG 2.5.3) holds. The id stays visible; the
          // detail is in `title`.
          aria-label="First failure"
          title={first.failure?.full}
          className="block min-w-0 break-words rounded-sm text-[0.9375rem] hover:underline"
        >
          <span className="text-muted-foreground">First failure</span>{" "}
          <span className="font-mono font-medium text-foreground">{first.checkId}</span>
          {first.failure?.expected !== undefined ? (
            <>
              {" "}
              <span className="first-failure-values">
                <span className="first-failure-value">
                  <span className="text-muted-foreground">expected</span>{" "}
                  <code data-testid="first-failure-expected" className="font-mono text-foreground">
                    {first.failure.expected}
                  </code>
                </span>{" "}
                <span className="first-failure-value">
                  <span className="text-muted-foreground">observed</span>{" "}
                  <code data-testid="first-failure-observed" className="font-mono text-fail">
                    {first.failure.observed}
                  </code>
                </span>
              </span>
            </>
          ) : first.failure?.reason !== undefined ? (
            <>
              {" "}<span data-testid="first-failure-reason" className="text-foreground">
                {first.failure.reason}
              </span>
            </>
          ) : null}
        </Link>
      )}
      {first?.kind === "lifecycle" && (
        <Link
          to={first.to}
          data-testid="first-failure"
          aria-label="First failure"
          title={first.detail}
          className="block min-w-0 break-words rounded-sm text-[0.9375rem] hover:underline"
        >
          <span className="text-muted-foreground">First failure</span>{" "}
          <span className="font-mono font-medium text-foreground">{first.label}</span>
          {first.detail && (
            <>
              {" "}<span data-testid="first-failure-reason" className="text-foreground">
                {first.detail}
              </span>
            </>
          )}
        </Link>
      )}
    </>
  );
}

/** The run the enclosing `/run/:runId` layout resolved. Child panes read
 *  it here instead of fetching it again (#694). */
export function useScaffoldRun(): RunDetail {
  return useOutletContext<RunDetail>();
}

/** The `/run/:runId` layout route element. Keyed by run, so moving to a
 *  different run starts fresh while child navigation inside one run keeps
 *  the scaffold, its fetch, live stream and rail state mounted. */
export function RunLayout() {
  const { runId = "" } = useParams();
  return <RunScaffold key={runId} runId={runId} />;
}

// The run report frame: header, tabs and, on Results, the rail. The
// active child route renders through `<Outlet>` with the resolved run as
// outlet context. Which tab, criterion, check, step or lifecycle block is
// active is read from the URL, so the frame never has to remount to
// follow navigation.
export function RunScaffold({ runId }: { runId: string }) {
  const { run, error, connection } = useRun(runId);
  const runVerification = run?.verification;
  const runNumber = run?.run_number;
  useEffect(() => {
    publishRunBreadcrumbDetail(
      runId,
      runVerification !== undefined && runNumber !== undefined
        ? { verification: runVerification, run_number: runNumber }
        : null,
    );
    return () => publishRunBreadcrumbDetail(runId, null);
  }, [runId, runVerification, runNumber]);
  const railWidth = useRailWidth();
  const workspaceRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  // The active child, matched explicitly against the full (decoded) path.
  const [search] = useSearchParams();
  const onResults = useMatch("/run/:runId/results") !== null;
  const onDefinition = useMatch("/run/:runId/definition") !== null;
  const activePair = useMatch("/run/:runId/check/:pair")?.params.pair;
  const activeCriterion = useMatch("/run/:runId/criterion/:criterionId")?.params.criterionId;
  const activeLifecycle = useMatch("/run/:runId/lifecycle/:blockKey")?.params.blockKey;
  const activeStep = activePair ? (search.get("step") ?? undefined) : undefined;
  const loaded = run !== null;
  // The Results panes size to the viewport minus the sticky header. The
  // header wraps on narrow widths and grows a first-failure line on fail,
  // so its measured height feeds `--run-header-h`; the fallback (no
  // ResizeObserver, first paint) is the single-line height.
  useEffect(() => {
    const header = headerRef.current;
    const workspace = workspaceRef.current;
    if (!header || !workspace || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      workspace.style.setProperty("--run-header-h", `${header.offsetHeight}px`);
    });
    observer.observe(header);
    return () => observer.disconnect();
  }, [loaded]);

  if (error) return <p className="error">{error}</p>;
  if (run === null) return <p className="text-sm text-muted-foreground">Loading…</p>;

  const active: RunTab = onDefinition
    ? "definition"
    : onResults || activePair || activeCriterion || activeLifecycle
      ? "results"
      : "summary";
  const railShown = !railWidth.hidden;
  return (
    <DefinitionProvider runId={runId} enabled={run.has_definition}>
      <div ref={workspaceRef} className="run-workspace min-w-0 max-w-full">
        <header
          ref={headerRef}
          className="run-workspace-header sticky top-14 z-30 mb-4 border-b bg-background pt-2"
        >
          <VerdictBand run={run} connection={connection} showFirstFailure={active !== "summary"} />
          {run.error && (
            <p role="alert" className="my-1 break-words text-sm text-destructive">
              {run.error}
            </p>
          )}
          <div className="flex min-w-0 items-center justify-between gap-3">
            <RunTabs run={run} active={active} />
            {active === "results" && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 shrink-0 gap-1.5 px-2 text-xs text-muted-foreground"
                aria-expanded={railShown}
                aria-controls="run-results-rail"
                data-testid="rail-toggle"
                onClick={() => railWidth.setHidden(railShown)}
              >
                <PanelLeft className="size-3.5" aria-hidden="true" />
                {railShown ? "Hide criteria" : "Show criteria"}
              </Button>
            )}
          </div>
        </header>

        {active === "results" ? (
          run.criteria.length === 0 && (run.lifecycle?.length ?? 0) === 0 && (run.children?.length ?? 0) === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              No criteria recorded{run.status === "running" ? " yet" : ""}.
            </p>
          ) : (
          <div
            className={cn(
              "run-results-grid grid min-w-0 max-w-full",
              railShown && "md:grid-cols-[var(--run-rail-width,17rem)_0.75rem_minmax(0,1fr)]",
            )}
            data-rail={railShown ? "shown" : "hidden"}
            style={{ "--run-rail-width": `${railWidth.width}px` } as React.CSSProperties}
          >
            {/* Hidden, not unmounted: filters and open groups survive a
                hide/show round trip. */}
            <aside
              id="run-results-rail"
              hidden={!railShown}
              className="min-w-0 max-w-full rounded-xl border bg-card px-3 pt-2 md:grid md:max-h-[calc(100vh_-_99px_-_var(--run-header-h,69px))] md:grid-rows-[auto_minmax(0,1fr)]"
            >
              <RunTree
                run={run}
                activeLifecycle={activeLifecycle}
                activePair={activePair}
                activeCriterion={activeCriterion}
                activeStep={activeStep}
              />
            </aside>
            {railShown && (
              <RailSplitter
                width={railWidth.width}
                min={railWidth.min}
                max={railWidth.max}
                onChange={railWidth.setRailWidth}
                onReset={railWidth.resetRailWidth}
              />
            )}
            <section
              className={cn(
                "run-results-detail min-w-0 py-3 md:max-h-[calc(100vh_-_99px_-_var(--run-header-h,69px))] md:overflow-y-auto md:py-0",
                railShown && "md:pl-4",
              )}
            >
              <Outlet context={run} />
            </section>
          </div>
          )
        ) : (
          <section className="min-w-0">
            <Outlet context={run} />
          </section>
        )}
      </div>
    </DefinitionProvider>
  );
}
