import { GatedJudgingNotice } from "../components/GatedJudgingNotice";
// Per-check evidence (#86, #206): a plain-language summary, then the
// check's slice of the trace rendered as legible rows (icon · label ·
// detail · Δ) with the raw JSON one click away, and a rich artifacts
// panel (screenshots inline, network HAR as a request table).

import { ChevronDown, ChevronRight, Layers, Maximize2, Minimize2, UserRound, X } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { fetchCheck, type ArtifactRef, type CheckDetail, type LifecycleBlock, type SpanModel, type TraceEvent } from "../api";
import { VerdictBadge, formatDuration, isImageArtifact } from "../ui";
import { assertionKey, isExplicitAssertion, compactValue, deliveryLayerLabel, describeWith, failureParts, formatEvent, groupTimeline, stepDuration, stepStatus, summarizeCheck, type TimelineNode } from "../format";
import { EventIcon } from "../components/EventIcon";
import { useVd } from "./definition-context";
import { type LoopNode, groupLoops, stepNavigation as navigationForStep } from "../step-presentation";
import { LoopGroup } from "../components/LoopGroup";
import { flowOrigin, type FlowOrigin } from "../definition";
import { lifecycleKey, lifecycleFailure, lifecycleScopePath } from "../lifecycle";
import { LifecycleStatusBadge } from "../components/LifecycleStatusBadge";

// The check's wall-clock span — first recorded event to last.
function checkDurationMs(timeline: TraceEvent[]): number | null {
  if (timeline.length < 2) return null;
  const a = Date.parse(timeline[0].ts);
  const b = Date.parse(timeline[timeline.length - 1].ts);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return b - a;
}

export function CheckMetadata({ detail }: { detail: CheckDetail }) {
  const duration = checkDurationMs(detail.timeline);
  return (
    <Card
      className="mb-4 gap-3 rounded-lg py-4 shadow-none"
      aria-label="Check metadata"
      data-testid="check-metadata"
    >
      <CardHeader className="px-4">
        <CardTitle className="text-sm">Metadata</CardTitle>
      </CardHeader>
      <CardContent className="px-4">
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Criterion</dt>
            <dd className="mt-0.5 break-all font-mono" data-testid="metadata-criterion">
              {detail.criterion_id}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Check ID</dt>
            <dd className="mt-0.5 break-all font-mono" data-testid="metadata-check-id">
              {detail.check_id}
            </dd>
          </div>
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-xs text-muted-foreground">
              Delivery-web layer span
            </dt>
            <dd className="mt-1 min-w-0" data-testid="metadata-layer-span">
              <SpanChain spans={detail.spans} showLabel={false} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Duration</dt>
            <dd className="mt-0.5 font-medium tabular-nums" data-testid="metadata-duration">
              {duration === null ? "—" : formatDuration(duration)}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}

function FailureBreakdown({
  detail,
  expr,
  compact = false,
}: {
  detail: string;
  expr?: string;
  compact?: boolean;
}) {
  const parts = failureParts(detail);
  return (
    <div className={`failure-breakdown${compact ? " compact" : ""}`}>
      {parts.expected !== undefined && (
        <dl className="failure-values" data-testid="assert-cmp">
          <div>
            <dt>Expected</dt>
            <dd>{parts.expected}</dd>
          </div>
          <div className="failure-observed">
            <dt>Observed</dt>
            <dd>{parts.observed}</dd>
          </div>
        </dl>
      )}
      {expr && (
        <code className="failure-rule" data-testid="assert-expr">
          {expr}
        </code>
      )}
      {parts.reason && (
        <p className="failure-reason" data-testid="assert-reason">
          {parts.reason}
        </p>
      )}
    </div>
  );
}

export function CheckSummary({ detail }: { detail: CheckDetail }) {
  const summary = summarizeCheck(detail);
  const tone =
    detail.verdict === "pass" ? "ok" : detail.verdict === "fail" ? "fail" : "inconclusive";
  const stepError = detail.verdict?.startsWith("inconclusive")
    ? detail.timeline
        .filter((event) => event.kind === "step_finished")
        .map((event) => formatEvent(event))
        .find((event) => event.tone === "fail" || event.tone === "inconclusive")
    : undefined;
  return (
    <section className={`check-summary tone-${tone}`} data-testid="check-summary" aria-label="Check outcome">
      <p className="summary-headline">{summary.headline}</p>
      <GatedJudgingNotice count={detail.gated_judging_steps} />
      {stepError?.detail && (
        <div className="mt-3 space-y-1">
          <h3 className="font-medium capitalize">{stepError.label}</h3>
          <p className="break-words">{stepError.detail}</p>
        </div>
      )}
      {summary.failing.length > 0 && (
        <ol className="summary-failing">
          {summary.failing.map((failure) => (
            <li key={failure.number} className="failure-card">
              <span className="failure-index">Assertion {failure.number}</span>
              <FailureBreakdown detail={failure.detail} expr={failure.expr} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function CheckAssertions({
  detail,
  assertionHref,
}: {
  detail: CheckDetail;
  assertionHref: (key: string) => string;
}) {
  const assertions = detail.timeline.filter((event) => event.kind === "assertion_evaluated");
  if (assertions.length === 0) return null;

  return (
    <Card className="min-w-0" aria-label="Assertions">
      <CardHeader className="px-4"><CardTitle className="text-lg">Assertions</CardTitle></CardHeader>
      <CardContent className="px-4">
        <ol className="divide-y">
          {assertions.map((event, index) => {
            const { expr, detail: result } = formatEvent(event);
            // Step judgments are shown in the step rather than a standalone timeline row.
            const key = isExplicitAssertion(event) ? assertionKey(event) : null;
            const state = event.state;
            const verdict = typeof state === "string" &&
              (state === "pass" || state === "fail" || state.startsWith("inconclusive")) ? state : null;
            return (
              <li key={event.seq} className="space-y-2 py-2 first:pt-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {key ? (
                    <Link to={assertionHref(key)} className="text-brand hover:underline">
                      Assertion {index + 1}
                    </Link>
                  ) : <span>Assertion {index + 1}</span>}
                  <VerdictBadge verdict={verdict} compact />
                </div>
                {(expr || result) && (
                  <code className="block whitespace-pre-wrap break-words text-[0.9375rem] text-muted-foreground">
                    {expr ?? result}
                  </code>
                )}
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}

// The full detail of one assertion (#284 follow-up): *what was asserted*
// (the recorded `expr` — the human-authored rule, e.g.
// `$steps.ok.outputs.exit_code == 1`), then the observed result — a
// failed comparison's `expected`/`actual` operands as a labelled pair
// (the `actual` carries the fail accent), or the verbatim detail for a
// non-comparison outcome (an inconclusive cause, a freeform judgment).
function AssertionDetail({ expr, detail, operands }: { expr?: string; detail: string; operands?: unknown }) {
  const values = operands && typeof operands === "object" && !Array.isArray(operands)
    ? Object.entries(operands) : [];
  return (
    <div className="assert-detail" data-testid="assert-detail">
      <FailureBreakdown detail={detail} expr={expr} compact />
      {values.length > 0 ? <dl className="mt-2 space-y-1 font-mono text-xs" data-testid="assertion-operands">
        {values.map(([path, value]) => <div key={path} className="flex flex-wrap gap-x-2">
          <dt className="break-all text-muted-foreground">{path}</dt>
          <dd className="whitespace-pre-wrap break-all">= {JSON.stringify(value)}</dd>
        </div>)}
      </dl> : <p className="mt-2 text-xs text-muted-foreground">{operands === undefined
        ? "Operand values were not recorded in this trace."
        : "No resolved operand values were recorded for this evaluation."}</p>}
      {operands !== undefined && <p className="mt-1 text-xs text-muted-foreground">Only evaluated, resolved paths and helpers are shown. Missing or unevaluated values are not JSON null.</p>}
    </div>
  );
}

// One trace event as a legible, self-contained row. The whole row is
// the disclosure control (#284 follow-up): a `<details>` whose
// `<summary>` is the entire icon·label·detail·time line plus a rotating
// caret, so the raw JSON is one click *anywhere on the row* away — not a
// pixel-hunt for a tiny "raw" link. A failed assertion also renders its
// expected/actual pair inline, always visible above the raw.
function TimelineRow({
  evt,
  prev,
  artifacts,
}: {
  evt: TraceEvent;
  prev: TraceEvent | undefined;
  artifacts: ArtifactRef[];
}) {
  const fe = formatEvent(evt, prev);
  const art = fe.blobSha ? artifacts.find((a) => a.id === fe.blobSha) : undefined;
  const isAssertion = evt.kind === "assertion_evaluated";
  return (
    <li
      className={`ev tone-${fe.tone}${isAssertion ? " ev-assertion" : ""}`}
      data-testid={isAssertion ? "assertion-row" : undefined}
      data-assertion-key={isAssertion ? assertionKey(evt) : undefined}
      style={isAssertion ? { scrollMarginTop: "calc(var(--check-context-height, 0px) + 1rem)" } : undefined}
    >
      <details className="ev-raw">
        <summary className="ev-summary">
          <span className="ev-row">
            <span className="ev-icon">
              <EventIcon name={fe.icon} />
            </span>
            <span className="ev-label">{fe.label}</span>
            <span className="ev-detail">
              {!isAssertion && fe.detail && (
                <span className="ev-detail-text" title={fe.detail}>
                  {fe.detail}
                </span>
              )}
              {art && (
                <a
                  className="ev-artifact"
                  href={art.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                >
                  open
                </a>
              )}
            </span>
            {/* This is a standalone point event (assertion, verdict,
                trailing capture) rather than a step group, so "since the
                previous event" is the correct and only meaningful
                reading — there is no start/finish span to report a
                duration over. The step row below uses `stepDuration`
                instead (#433); the two `ev-time` columns look alike but
                answer different questions — do not fold them back
                together. */}
            <span className="ev-time" title={evt.ts}>
              {fe.delta ?? ""}
            </span>
            <ChevronRight className="ev-caret" aria-hidden="true" />
          </span>
          {isAssertion && (fe.expr || fe.detail) && (
            <AssertionDetail expr={fe.expr} detail={fe.detail} operands={evt.operands} />
          )}
        </summary>
        <pre className="ev-raw-pre">{fe.raw}</pre>
      </details>
      {/* #284 follow-up: a captured screenshot renders inline in the
          timeline (a thumbnail that expands), so the failure evidence is
          right at the step that produced it — not only in the Artifacts
          panel below. */}
      {art && isImageArtifact(art.kind, art.url) && (
        <div className="ev-shot" data-testid="ev-shot">
          <ScreenshotArtifact artifact={art} />
        </div>
      )}
    </li>
  );
}

// Pretty-print a value for the request/response inspector: JSON strings
// and objects are re-indented; anything else is shown as-is.
function pretty(v: unknown): string {
  if (typeof v === "string") {
    try {
      return JSON.stringify(JSON.parse(v), null, 2);
    } catch {
      return v;
    }
  }
  try {
    return JSON.stringify(v, null, 2);
  } catch {
    return String(v);
  }
}

function StructuredOutputs({
  outputs,
}: {
  outputs: { name: string; value: unknown; seq: number }[];
}) {
  if (outputs.length === 0) return null;
  return (
    <div className="structured-outputs" data-testid="structured-outputs">
      {outputs.map((output) => {
        const rows = Array.isArray(output.value) ? output.value : null;
        const records =
          rows &&
          rows.every(
            (row) => row !== null && typeof row === "object" && !Array.isArray(row),
          )
            ? (rows as Record<string, unknown>[])
            : null;
        const columns = records
          ? [...new Set(records.flatMap((row) => Object.keys(row)))]
          : [];
        return (
          <section key={output.seq} className="structured-output">
            <div className="structured-output-title">
              <strong>{output.name}</strong>
              {rows && (
                <span>
                  {rows.length} row{rows.length === 1 ? "" : "s"}
                </span>
              )}
            </div>
            {records && columns.length > 0 ? (
              <div className="structured-table-wrap">
                <table className="structured-table">
                  <thead>
                    <tr>
                      {columns.map((column) => (
                        <th key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((row, index) => (
                      <tr key={index}>
                        {columns.map((column) => (
                          <td key={column}>
                            <code>{compactValue(row[column])}</code>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <pre>{pretty(output.value)}</pre>
            )}
          </section>
        );
      })}
    </div>
  );
}

// Request/response inspector for an `api/*` (or `db/*`) step — the method
// · url · response status on one line, with the request and response
// bodies pretty-printed and collapsible (the response opens on a 4xx/5xx
// so the failure body — often the root cause — is right there). Reads the
// request from the step's `with:` and the response from its observations;
// returns null for a step that isn't an HTTP exchange.
function ApiExchange({ node }: { node: Extract<TimelineNode, { kind: "step" }> }) {
  const started = node.events[0];
  const w =
    started.with && typeof started.with === "object"
      ? (started.with as Record<string, unknown>)
      : {};
  const obs = (name: string): unknown =>
    node.events.find(
      (e) =>
        (e.kind === "step_observation" || e.kind === "setup_step_observation") &&
        e.output_name === name,
    )?.value;
  const method = typeof w.method === "string" ? w.method : undefined;
  const url = typeof w.url === "string" ? w.url : undefined;
  const reqBody = w.body;
  const status = obs("status");
  const respBody = obs("body") ?? obs("body_text");
  if (url === undefined && status === undefined) return null;
  const bad = typeof status === "number" && status >= 400;
  return (
    <div className="api-exchange" data-testid="api-exchange">
      <div className="ax-line">
        {method && <span className="ax-method">{method}</span>}{" "}
        {url && <span className="ax-url">{url}</span>}
        {status !== undefined && (
          <span className={`ax-status ${bad ? "bad" : "ok"}`}>{String(status)}</span>
        )}
      </div>
      {reqBody !== undefined && reqBody !== null && reqBody !== "" && (
        <details className="ax-body">
          <summary>request body</summary>
          <pre>{pretty(reqBody)}</pre>
        </details>
      )}
      {respBody !== undefined && respBody !== null && respBody !== "" && (
        <details className="ax-body" open={bad}>
          <summary>response body</summary>
          <pre>{pretty(respBody)}</pre>
        </details>
      )}
    </div>
  );
}

// Evidence captured on this step (#280 polish): screenshot / DOM /
// network / video blobs recorded as `capture/*` observations, nested
// under the step that produced them (Allure-style) instead of a side
// panel — reusing the same viewers.
function StepCaptures({
  node,
  artifacts,
  expandedScreenshot = false,
}: {
  node: Extract<TimelineNode, { kind: "step" }>;
  artifacts: ArtifactRef[];
  expandedScreenshot?: boolean;
}) {
  const caps = node.events
    .filter(
      (e) =>
        (e.kind === "step_observation" || e.kind === "setup_step_observation") &&
        typeof e.blob_sha256 === "string" &&
        typeof e.output_name === "string" &&
        (e.output_name as string).startsWith("capture/") &&
        e.output_name !== "capture/session-evidence",
    )
    .map((e) => ({
      kind: e.output_name as string,
      art: artifacts.find((a) => a.id === e.blob_sha256),
    }))
    .filter((c): c is { kind: string; art: ArtifactRef } => c.art !== undefined);
  if (caps.length === 0) return null;
  // The target-rect capture is an overlay input for the screenshot, not a
  // row of its own (mirrors the old Artifacts panel).
  const shot = caps.find((c) => isImageArtifact(c.art.kind, c.art.url));
  const rectsUrl = shot
    ? caps.find((c) => c.kind === "capture/target-rect")?.art.url
    : undefined;
  const shown = shot ? caps.filter((c) => c.kind !== "capture/target-rect") : caps;
  return (
    <div className="step-captures" data-testid="step-captures">
      {shown.map((c) => (
        <div className="artifact" key={c.art.id}>
          <p className="kv">
            <strong>{artifactLabel(c.art.kind)}</strong> ·{" "}
            <a href={c.art.url} target="_blank" rel="noreferrer">
              open
            </a>
          </p>
          {c.art.mask_counts &&
            Object.entries(c.art.mask_counts).map(([name, count]) => (
              <p className="muted" key={name}>
                [redacted:{name}] ×{count}
              </p>
            ))}
          {isImageArtifact(c.art.kind, c.art.url) && (
            <ScreenshotArtifact artifact={c.art} rectsUrl={rectsUrl} initiallyExpanded={expandedScreenshot} />
          )}
          {c.kind === "capture/network" && <HarTable url={c.art.url} />}
          {c.kind === "capture/dom" && <DomViewer url={c.art.url} />}
          {c.kind === "capture/video" && <VideoArtifact artifact={c.art} />}
        </div>
      ))}
    </div>
  );
}

// Keep the compact resolved-only summary for old snapshots and ordinary
// literal parameters. When the snapshot carries an authored reference,
// show that reference next to the value the runtime persisted (#492).
function describeStepWith(
  resolved: unknown,
  authored: Record<string, unknown> | undefined,
): string {
  if (!resolved || typeof resolved !== "object" || Array.isArray(resolved)) {
    return describeWith(resolved);
  }
  const values = resolved as Record<string, unknown>;
  const hasReference = Object.entries(values).some(([name, value]) => {
    const source = authored?.[name];
    return typeof source === "string" && source.startsWith("$") &&
      source !== value;
  });
  if (!hasReference) return describeWith(resolved);
  return Object.entries(values).map(([name, value]) => {
    const source = authored?.[name];
    return typeof source === "string" && source.startsWith("$") &&
        source !== value
      ? `${name}=${source} → ${compactValue(value)}`
      : `${name}=${compactValue(value)}`;
  }).join(" · ");
}

// A step's lifecycle collapsed into one row: the action + its
// status-propagated outcome + observation count as the summary, its
// observations one click away. A judging step's implicit verdict (#280)
// is folded in via `stepStatus`, so a failed judgment paints the step
// red and surfaces its reason inline — never a green "step ok" wrapping
// a red failure. Failed steps auto-expand (Allure-style). The
// check-level signal (explicit assertions, verdict, captures) stays
// outside any group, so nothing load-bearing is hidden.
function StepGroup({
  node,
  lifecycle,
  prevOf,
  artifacts,
  selected,
  selectedFromScroll,
  rawExpanded,
  onRawExpandedChange,
}: {
  node: Extract<TimelineNode, { kind: "step" }>;
  lifecycle?: LifecycleBlock;
  prevOf: (evt: TraceEvent) => TraceEvent | undefined;
  artifacts: ArtifactRef[];
  selected?: boolean;
  selectedFromScroll?: boolean;
  rawExpanded: boolean;
  onRawExpandedChange: (expanded: boolean) => void;
}) {
  const started = node.events[0];
  // Scalar (non-blob) observations — the outputs the action pulled from
  // the live web (e.g. `satisfied`, `count`, `status`). Surfaced inline
  // so a step is as legible as an assertion (#284 follow-up); blob
  // captures are excluded (they render as their own rows / thumbnails).
  const scalarObs = node.events
    .filter(
      (e) =>
        (e.kind === "step_observation" || e.kind === "setup_step_observation") &&
        typeof e.blob_sha256 !== "string",
    )
    .map((e) => ({
      name: typeof e.output_name === "string" ? e.output_name : "output",
      value: e.value,
      seq: e.seq,
    }));
  const structuredObs = scalarObs.filter(
    (observation) =>
      observation.value !== null && typeof observation.value === "object",
  );
  const inlineObs = scalarObs.filter(
    (observation) =>
      observation.value === null || typeof observation.value !== "object",
  );
  // Non-capture blob observations (for example a large api/call body)
  // still need a route to their artifact. Keep those event rows inside
  // the expanded diagnostic subtree; capture/* blobs use the richer
  // viewers below.
  const blobObs = node.events.filter(
    (e) =>
      (e.kind === "step_observation" || e.kind === "setup_step_observation") &&
      typeof e.blob_sha256 === "string" &&
      !(typeof e.output_name === "string" && e.output_name.startsWith("capture/")),
  );
  const fe = formatEvent(started, prevOf(started));
  const status = stepStatus(node);
  // The step's own duration (#433), not `fe.delta` (the gap since the
  // *previous* event, which a wait/timeout step can dwarf). `null` while
  // the step has no `step_finished` yet.
  const duration = stepDuration(node);
  const finished = node.events.find(
    (e) => e.kind === "step_finished" || e.kind === "setup_step_finished",
  );
  // Selection remains URL/highlight state, while disclosure is seeded once
  // and then belongs to the reader; scroll-spy selections never seed it (#492).
  const selectedOnMount = Boolean(selected && !selectedFromScroll);
  const [open, setOpen] = useState(status.failed || selectedOnMount);
  // #503 / #435: the summary's own `md:sticky` pin is dropped while its
  // step is open. Reproduced against a real run (`duhem-dashboard`
  // served over the fixture): with a step expanded, at the scroller's
  // (`.run-results-detail`) max scrollTop, the sticky summary still
  // overlapped the top of its own now-fully-scrolled `.step-body` — the
  // container had run out of room to scroll the body's tail clear of
  // it. `scroll-padding-top` (already on `.run-results-detail` via
  // `scroll-margin-top`, `styles.css`) only helps a *programmatic*
  // landing scroll (selecting a step from the rail); it does nothing
  // for a reader manually scrolling through an open body, which is
  // what #435 reports. A bottom-runway fix alone
  // (`.run-detail-runway`'s `padding-bottom`, `styles.css`) would
  // still have to *guess* this summary's own height to size the
  // runway — it wraps to more than one line whenever the detail text
  // or an HTTP-status chip pushes it, so there is no fixed constant to
  // reuse, and `--check-context-height` alone isn't a bound on it.
  // Dropping the pin while open removes that unknown-height
  // contributor outright: a step's identity while reading its body is
  // still carried by the rail and by `check-context` (#420), so losing
  // the per-step pin only while expanded costs a reader nothing. (Kept
  // as a JS class swap, not a stylesheet override, because
  // `styles.css` is deliberately kept inside Tailwind's `components`
  // layer — see its file banner — so every Tailwind utility class,
  // `md:sticky` included, always wins the cascade over it.)
  const stickyClass = open
    ? ""
    : "md:sticky md:top-[var(--check-context-height)] md:z-10";
  const disclosureSeeded = useRef(status.failed || selectedOnMount);
  const wasSelected = useRef(Boolean(selected));
  useEffect(() => {
    if (!selected) {
      wasSelected.current = false;
      return;
    }
    if (!wasSelected.current) {
      wasSelected.current = true;
      if (!selectedFromScroll && !disclosureSeeded.current) {
        disclosureSeeded.current = true;
        setOpen(true);
      }
    }
  }, [selected, selectedFromScroll]);
  // Overlay authored intent from the recorded VD snapshot (#302).
  // Description is prose for readers; id remains the stable reference.
  const vd = useVd();
  const cid = typeof started.criterion_id === "string" ? started.criterion_id : "";
  const chid = typeof started.check_id === "string" ? started.check_id : "";
  const uses = typeof started.uses === "string" ? started.uses : "step";
  const flow = flowOrigin(started.flow);
  const label = (lifecycle
    ? vd?.lifecycleStepLabel(lifecycle.phase, lifecycle.scope, node.stepIndex, flow)
    : flow ? vd?.flowStepLabel(flow) : vd?.stepLabel(cid, chid, node.stepIndex)
  ) ?? `${uses} #${node.stepIndex}`;
  const layer = deliveryLayerLabel(started.layer);
  const authoredWith = lifecycle
    ? vd?.lifecycleStepWith(lifecycle.phase, lifecycle.scope, node.stepIndex, flow)
    : vd?.stepWith(cid, chid, node.stepIndex, flow);
  const detailText = [fe.label, describeStepWith(started.with, authoredWith)]
    .filter(Boolean)
    .join(" · ");
  const statusObs = scalarObs.find(
    (observation) => observation.name === "status" && typeof observation.value === "number",
  );
  const httpStatus = statusObs?.value as number | undefined;
  const judgmentExpr =
    typeof node.judgment?.expr === "string" ? node.judgment.expr : undefined;
  const judgmentDetail =
    typeof node.judgment?.detail === "string" ? node.judgment.detail : status.reason;
  return (
    <li
      id={`step-${flow?.iteration === undefined ? node.stepIndex : navigationForStep(node, vd).key}`}
      className={`ev step-group tone-${status.tone}${selected ? " step-selected" : ""}`}
      data-testid="step-group"
      data-step-index={node.stepIndex}
      data-step-node={flow?.iteration === undefined ? undefined : node.key}
      data-flow-iteration={flow?.iteration}
      data-flow-invocation={flow?.invocation}
      data-flow-name={flow?.name}
    >
      <details
        open={open}
        onToggle={(event) => setOpen(event.currentTarget.open)}
      >
        <summary
          className={[
            "step-summary",
            stickyClass,
            "md:border-b md:bg-background/95 md:backdrop-blur",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {/* Primary line: status icon + action. Successful steps rely on
              the green check alone; only exceptional outcomes need text. */}
          <span className="ev-row">
            <span className="ev-icon">
              <EventIcon name={status.icon} />
            </span>
            <span className="ev-label" title={label}>{label}</span>
            <span className={layer || typeof started.session === "string" || status.tone !== "ok"
              ? "ev-detail step-summary-detail" : "ev-detail"}>
              {typeof started.session === "string" && (
                <Badge variant="ghost" className="max-w-24 px-0.5" data-testid="step-session">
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
              {detailText && (
                <span className="ev-detail-text" title={detailText}>
                  {detailText}
                </span>
              )}
              {httpStatus !== undefined && (
                <span
                  className={`api-status ${httpStatus >= 400 ? "bad" : "ok"}`}
                  data-testid="api-status"
                >
                  → {httpStatus}
                </span>
              )}
              {status.tone !== "ok" && (
                <span className={`step-outcome tone-${status.tone}`} data-testid="step-outcome">
                  {status.label.replace(/^step /, "")}
                </span>
              )}
            </span>
            <span
              className="ev-time min-w-max"
              data-testid="step-time"
              title={finished ? `${started.ts} → ${finished.ts}` : started.ts}
            >
              {duration ?? ""}
            </span>
            <ChevronRight className="ev-caret" aria-hidden="true" />
          </span>
          {/* Secondary block: what it observed + (for a failed judgment)
              the reason — each on its own line, never crammed inline with
              the action text (#284 follow-up). */}
          {(inlineObs.length > 0 || status.reason) && (
            <span className="step-detail">
              {inlineObs.length > 0 && (
                <span className="step-obs" data-testid="step-obs">
                  {inlineObs.map((o) => {
                    const judged = o.name === "satisfied";
                    const tone = judged ? (o.value === true ? "ok" : "fail") : "";
                    return (
                      <span key={o.seq} className={`obs-chip${tone ? ` tone-${tone}` : ""}`}>
                        <span className="obs-k">{o.name}</span>
                        <code className="obs-v">{compactValue(o.value)}</code>
                      </span>
                    );
                  })}
                </span>
              )}
              {status.reason && (
                <span className="step-reason" data-testid="step-reason">
                  <FailureBreakdown
                    detail={judgmentDetail}
                    expr={judgmentExpr}
                    compact
                  />
                </span>
              )}
            </span>
          )}
        </summary>
        <div className="step-body">
          {status.tone === "fail" && (
            <StepCaptures node={node} artifacts={artifacts} expandedScreenshot />
          )}
          {status.tone === "inconclusive" && (
            <section className="step-inconclusive-lead" data-testid="step-inconclusive-lead">
              <strong>{status.reason || status.label}</strong>
              {typeof started.with === "object" && started.with !== null &&
                typeof (started.with as Record<string, unknown>).timeout === "string" && (
                  <span>Deadline: {(started.with as Record<string, unknown>).timeout as string}</span>
                )}
            </section>
          )}
          {/* For an api/db step, a legible request/response inspector —
              method · url · status + pretty-printed bodies — nested under
              the step (the api analogue of a screenshot attachment). */}
          <ApiExchange node={node} />
          <StructuredOutputs outputs={structuredObs} />
          {node.events.some(isExplicitAssertion) && <ol className="mt-3 space-y-2">
            {node.events.filter(isExplicitAssertion).map((event) => <TimelineRow
              key={event.seq} evt={event} prev={prevOf(event)} artifacts={artifacts} />)}
          </ol>}
          {/* ui evidence (screenshot / DOM / network / video) nested under
              the step that captured it, not a side panel. */}
          {status.tone !== "fail" && <StepCaptures node={node} artifacts={artifacts} />}
          {blobObs.length > 0 && (
            <ol className="step-blob-events" data-testid="step-blob-events">
              {blobObs.map((event) => (
                <TimelineRow
                  key={event.seq}
                  evt={event}
                  prev={prevOf(event)}
                  artifacts={artifacts}
                />
              ))}
            </ol>
          )}
          {/* Lifecycle events are one diagnostic subtree, not a repeated
              started/observed/finished mini-timeline. */}
          <details
            className="step-raw"
            data-testid="step-raw"
            open={rawExpanded}
            onToggle={(event) => onRawExpandedChange(event.currentTarget.open)}
          >
            <summary className="step-raw-title">
              Raw step data · {node.events.length} events
            </summary>
            <pre>{JSON.stringify(node.events, null, 2)}</pre>
          </details>
        </div>
      </details>
    </li>
  );
}

type StepNode = Extract<TimelineNode, { kind: "step" }>;
type FlowGroupNode = {
  kind: "flow";
  key: string;
  origin: FlowOrigin;
  steps: StepNode[];
};

function groupFlowSteps(nodes: (TimelineNode | LoopNode)[]): (TimelineNode | FlowGroupNode | LoopNode)[] {
  const grouped: (TimelineNode | FlowGroupNode | LoopNode)[] = [];
  for (const node of nodes) {
    if (node.kind !== "step") {
      grouped.push(node);
      continue;
    }
    const origin = flowOrigin(node.events[0].flow);
    if (!origin || origin.iteration !== undefined) {
      grouped.push(node);
      continue;
    }
    const previous = grouped[grouped.length - 1];
    if (
      previous?.kind === "flow" &&
      previous.origin.name === origin.name &&
      previous.origin.invocation === origin.invocation
    ) {
      previous.steps.push(node);
      continue;
    }
    grouped.push({
      kind: "flow",
      key: `flow:${origin.name}:${origin.invocation}:${node.stepIndex}`,
      origin,
      steps: [node],
    });
  }
  return grouped;
}

function FlowGroup({
  group,
  lifecycle,
  prevOf,
  artifacts,
  selectedStep,
  selectedNodeKey,
  selectedFromScroll,
  rawExpandedSteps,
  onRawExpandedChange,
}: {
  group: FlowGroupNode;
  lifecycle?: LifecycleBlock;
  prevOf: (evt: TraceEvent) => TraceEvent | undefined;
  artifacts: ArtifactRef[];
  selectedStep?: number;
  selectedNodeKey?: string;
  selectedFromScroll?: boolean;
  rawExpandedSteps: ReadonlySet<number | string>;
  onRawExpandedChange: (stepIndex: number | string, expanded: boolean) => void;
}) {
  const vd = useVd();
  const started = group.steps[0].events[0];
  const criterionId = typeof started.criterion_id === "string" ? started.criterion_id : "";
  const checkId = typeof started.check_id === "string" ? started.check_id : "";
  const label = (lifecycle
    ? vd?.lifecycleFlowLabel(lifecycle.phase, lifecycle.scope, group.origin)
    : vd?.flowLabel(criterionId, checkId, group.origin)) ?? group.origin.invocation;
  return (
    <li
      className="flow-group"
      data-testid="flow-group"
      data-flow-invocation={group.origin.invocation}
      data-flow-name={group.origin.name}
    >
      <div className="flow-group-header">
        <span className="flow-group-label">{label}</span>
        <code>{group.origin.name}</code>
      </div>
      <ol className="flow-step-list">
        {group.steps.map((node) => (
          <StepGroup
            key={node.key}
            node={node}
            lifecycle={lifecycle}
            prevOf={prevOf}
            artifacts={artifacts}
            selected={selectedNodeKey ? selectedNodeKey === node.key : selectedStep === node.stepIndex}
            selectedFromScroll={selectedFromScroll && (selectedNodeKey ? selectedNodeKey === node.key : selectedStep === node.stepIndex)}
            rawExpanded={rawExpandedSteps.has(node.stepIndex)}
            onRawExpandedChange={(expanded) =>
              onRawExpandedChange(node.stepIndex, expanded)}
          />
        ))}
      </ol>
    </li>
  );
}

export function Timeline({
  events,
  lifecycle,
  artifacts = [],
  selectedStep,
  selectedNodeKey,
  selectedFromScroll = false,
  rawExpandedSteps = new Set<number | string>(),
  onRawExpandedChange = () => {},
}: {
  events: TraceEvent[];
  lifecycle?: LifecycleBlock;
  artifacts?: ArtifactRef[];
  selectedStep?: number;
  selectedNodeKey?: string;
  selectedFromScroll?: boolean;
  rawExpandedSteps?: ReadonlySet<number | string>;
  onRawExpandedChange?: (stepIndex: number | string, expanded: boolean) => void;
}) {
  const nodes = groupFlowSteps(groupLoops(groupTimeline(events)));
  const idx = new Map(events.map((e, i) => [e.seq, i]));
  const prevOf = (evt: TraceEvent) => events[(idx.get(evt.seq) ?? 0) - 1];
  return (
    <ol className="timeline">
      {nodes.map((n) =>
        n.kind === "loop" ? (
          <li key={n.key} className="flow-group">
            <LoopGroup group={n} selectedKey={selectedNodeKey} renderStep={(node) => (
              <StepGroup key={node.key} node={node} lifecycle={lifecycle} prevOf={prevOf} artifacts={artifacts}
                selected={selectedNodeKey === node.key}
                selectedFromScroll={selectedFromScroll}
                rawExpanded={rawExpandedSteps.has(node.key)}
                onRawExpandedChange={(expanded) => onRawExpandedChange(node.key, expanded)} />
            )} />
          </li>
        ) : n.kind === "flow" ? (
          <FlowGroup
            key={n.key}
            group={n}
            lifecycle={lifecycle}
            prevOf={prevOf}
            artifacts={artifacts}
            selectedStep={selectedStep}
            selectedNodeKey={selectedNodeKey}
            selectedFromScroll={selectedFromScroll}
            rawExpandedSteps={rawExpandedSteps}
            onRawExpandedChange={onRawExpandedChange}
          />
        ) : n.kind === "step" ? (
          <StepGroup
            key={n.key}
            node={n}
            lifecycle={lifecycle}
            prevOf={prevOf}
            artifacts={artifacts}
            selected={selectedNodeKey ? selectedNodeKey === n.key : selectedStep === n.stepIndex}
            selectedFromScroll={selectedFromScroll && (selectedNodeKey ? selectedNodeKey === n.key : selectedStep === n.stepIndex)}
            rawExpanded={rawExpandedSteps.has(flowOrigin(n.events[0].flow)?.iteration === undefined ? n.stepIndex : n.key)}
            onRawExpandedChange={(expanded) =>
              onRawExpandedChange(flowOrigin(n.events[0].flow)?.iteration === undefined ? n.stepIndex : n.key, expanded)}
          />
        ) : (
          <TimelineRow key={n.key} evt={n.event} prev={prevOf(n.event)} artifacts={artifacts} />
        ),
      )}
    </ol>
  );
}

export function LifecycleSections({ blocks }: { blocks: LifecycleBlock[] }) {
  if (blocks.length === 0) return null;
  return (
    <section className="mb-4 space-y-3" aria-label={`${blocks[0].phase} lifecycle`}>
      {blocks.map((block, index) => (
        <div key={`${block.started_at}-${index}`} id={`lifecycle-${lifecycleKey(block)}`} data-testid={`check-lifecycle-${block.phase}`} className="scroll-mt-20 rounded-md border-l-2 border-muted px-3 py-2">
          <h3 className="mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold">
            <span className="font-mono">{lifecycleScopePath(block)}</span>{" "}
            <span className="text-muted-foreground">{block.phase}</span>
            <LifecycleStatusBadge status={block.status} />
            {block.registered_by && <span className="text-sm">Cleanup of flow <span className="font-mono">{block.registered_by.flow}</span> (call <span className="font-mono">{block.registered_by.call}</span>) registered at <span className="font-mono">{lifecycleScopePath(block)}</span></span>}
            {block.phase === "teardown" && <span className="text-sm">{block.cleanup_policy === "required" ? "Required cleanup" : block.cleanup_policy === "diagnostic_only" ? "Diagnostic cleanup" : "Cleanup policy unknown"}</span>}
          </h3>
          {lifecycleFailure(block) && <p className="mb-2 whitespace-pre-wrap break-words text-sm text-fail">{lifecycleFailure(block)}</p>}
          <Timeline events={block.timeline} lifecycle={block} />
        </div>
      ))}
    </section>
  );
}

// ④ delivery-web span chain (#193 over #192 data): the ordered layers
// the check actually crossed, colored by outcome; the first broken
// layer carries its detail. Empty spans = a pre-tag or untagged run —
// say "layer unknown", never guess.
export function SpanChain({
  spans,
  showLabel = true,
}: {
  spans: SpanModel[];
  showLabel?: boolean;
}) {
  if (spans.length === 0) {
    return (
      <p className="kv muted" data-testid="spanchain-unknown">
        {showLabel && "delivery web: "}layer unknown (run predates layer tags or steps are untagged)
      </p>
    );
  }
  const groups = spans.reduce<
    { seq: number; layer: string; ok: boolean; detail?: string; count: number }[]
  >((acc, span) => {
    const last = acc[acc.length - 1];
    if (last?.layer === span.layer) {
      last.count += 1;
      last.ok = last.ok && span.ok;
      if (!span.ok && !last.detail) last.detail = span.detail;
    } else {
      acc.push({ ...span, count: 1 });
    }
    return acc;
  }, []);
  return (
    <div className="spanchain" data-testid="spanchain">
      {showLabel && <span className="span-label">Delivery web</span>}
      <span className="span-path">
        {groups.map((s, i) => (
          <span className="span-segment" key={s.seq}>
            {i > 0 && <ChevronRight className="span-sep" aria-hidden="true" />}
            <span
              className={`span-node ${s.ok ? "span-ok" : "span-fail"}`}
              title={`${s.count} step${s.count === 1 ? "" : "s"}${
                s.detail ? ` — ${s.detail}` : ""
              }`}
            >
              {deliveryLayerLabel(s.layer)}
              {s.count > 1 && <span className="span-count">{s.count} steps</span>}
              {!s.ok && <X className="span-x" aria-hidden="true" />}
            </span>
          </span>
        ))}
      </span>
    </div>
  );
}

function artifactLabel(kind: string): string {
  switch (kind) {
    case "capture/screenshot":
      return "Screenshot";
    case "capture/step-screenshot":
      return "Step screenshot";
    case "capture/dom":
      return "DOM snapshot";
    case "capture/network":
      return "Network (HAR)";
    case "capture/target-rect":
      return "Target highlight";
    case "capture/video":
      return "Video";
    default:
      return kind;
  }
}

interface HarHeader {
  name: string;
  value: string;
}
interface HarEntry {
  request: { method: string; url: string; headers?: HarHeader[]; postData?: { text?: string } };
  response: { status: number; headers?: HarHeader[]; content?: { text?: string } };
}

function HarHeaders({ title, headers }: { title: string; headers?: HarHeader[] }) {
  if (!headers || headers.length === 0) return null;
  return (
    <div className="har-kv">
      <h4>{title}</h4>
      <dl>
        {headers.map((h, i) => (
          <Fragment key={i}>
            <dt>{h.name}</dt>
            <dd>{h.value}</dd>
          </Fragment>
        ))}
      </dl>
    </div>
  );
}

function HarBody({ title, text }: { title: string; text?: string }) {
  if (text === undefined || text === "") return null;
  return (
    <div className="har-body">
      <h4>{title}</h4>
      <pre>{text}</pre>
    </div>
  );
}

// One request row that expands to its redacted headers + bodies (the
// data is already in the fetched blob — a real inspector, no new fetch).
function HarRow({ entry }: { entry: HarEntry }) {
  const ok = entry.response.status < 400;
  const [open, setOpen] = useState(!ok);
  return (
    <>
      <tr
        className={`har-row${ok ? "" : " har-bad"}`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((o) => !o);
          }
        }}
        tabIndex={0}
        role="button"
        aria-expanded={open}
        data-testid="har-row"
      >
        <td>
          {open ? (
            <ChevronDown className="har-caret" aria-hidden="true" />
          ) : (
            <ChevronRight className="har-caret" aria-hidden="true" />
          )}{" "}
          {entry.request.method}
        </td>
        <td className="har-url" title={entry.request.url}>
          {entry.request.url}
        </td>
        <td>
          <span className={`status-pill ${ok ? "ok" : "bad"}`}>{entry.response.status}</span>
        </td>
      </tr>
      {open && (
        <tr className="har-detail">
          <td colSpan={3}>
            <HarHeaders title="request headers" headers={entry.request.headers} />
            <HarBody title="request body" text={entry.request.postData?.text} />
            <HarHeaders title="response headers" headers={entry.response.headers} />
            <HarBody title="response body" text={entry.response.content?.text} />
          </td>
        </tr>
      )}
    </>
  );
}

// Render a fetched HAR blob as a request table — the network evidence
// read for humans, redaction markers intact, each row expandable.
export function HarTable({ url }: { url: string }) {
  const [entries, setEntries] = useState<HarEntry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    // Reset on url change so switching artifacts never shows stale rows.
    setEntries(null);
    setErr(null);
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((h) => {
        if (!live) return;
        const e = h?.log?.entries;
        setEntries(Array.isArray(e) ? e : []);
      })
      .catch((e) => live && setErr(String(e)));
    return () => {
      live = false;
    };
  }, [url]);
  if (err) return <p className="muted">could not load HAR: {err}</p>;
  if (entries === null) return <p className="muted">loading requests…</p>;
  if (entries.length === 0) return <p className="muted">no requests recorded</p>;
  // Wrapped so a long request URL / body scrolls *within the block*
  // instead of stretching the evidence panel and the whole page (#284
  // follow-up).
  return (
    <div className="har-wrap">
      <table className="har" data-testid="har-table">
        <thead>
          <tr>
            <th>method</th>
            <th>URL</th>
            <th>status</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e, i) => (
            <HarRow key={i} entry={e} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Inline viewer for a captured DOM snapshot: the HTML rendered in a
// fully sandboxed iframe (no scripts, no same-origin — the snapshot is
// untrusted page content) plus text search over the source, so you can
// ask "was this node ever present?" without downloading the blob.
export function DomViewer({ url }: { url: string }) {
  const [html, setHtml] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [showRender, setShowRender] = useState(false);
  useEffect(() => {
    let live = true;
    setHtml(null);
    setErr(null);
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
      })
      .then((t) => live && setHtml(t))
      .catch((e) => live && setErr(String(e)));
    return () => {
      live = false;
    };
  }, [url]);
  // Lowercase the (potentially large) snapshot once, not on every
  // keystroke — the search box stays responsive.
  const haystack = useMemo(() => (html ?? "").toLowerCase(), [html]);
  if (err) return <p className="muted">could not load DOM: {err}</p>;
  if (html === null) return <p className="muted">loading DOM…</p>;
  const matches = q ? haystack.split(q.toLowerCase()).length - 1 : 0;
  return (
    <div className="dom-viewer" data-testid="dom-viewer">
      <div className="dom-search">
        <input
          type="search"
          placeholder="search the snapshot…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="search the DOM snapshot"
        />
        {q && (
          <span className="muted" data-testid="dom-matches">
            {matches} match{matches === 1 ? "" : "es"}
          </span>
        )}
        <button
          type="button"
          className="dom-toggle"
          onClick={() => setShowRender((s) => !s)}
          aria-expanded={showRender}
          data-testid="dom-render-toggle"
        >
          {showRender ? "hide rendered snapshot" : "show rendered snapshot"}
        </button>
      </div>
      {showRender && (
        <>
          {/* sandbox="" disables scripts and same-origin — snapshot is untrusted. */}
          <iframe className="dom-frame" sandbox="" srcDoc={html} title="DOM snapshot" />
          <p className="muted dom-note">Rendered without external assets — structure and text, not pixels (see the screenshot for that).</p>
        </>
      )}
    </div>
  );
}

interface TargetRect {
  selector: string;
  expected: string;
  found: boolean;
  rect?: { x: number; y: number; width: number; height: number } | null;
}

// Image artifacts render as an inline thumbnail — a full-bleed
// screenshot dominates the panel otherwise. Click toggles to full
// size. When a `capture/target-rect` (#214) is available, the expanded
// view overlays "where the assertion looked" and notes absent targets.
export function ScreenshotArtifact({
  artifact,
  rectsUrl,
  initiallyExpanded = false,
}: {
  artifact: ArtifactRef;
  rectsUrl?: string;
  initiallyExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const [rects, setRects] = useState<TargetRect[]>([]);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    if (!rectsUrl) {
      setRects([]);
      return;
    }
    let live = true;
    fetch(rectsUrl)
      .then((r) => r.json())
      .then((j) => live && setRects(Array.isArray(j) ? j : []))
      .catch(() => live && setRects([]));
    return () => {
      live = false;
    };
  }, [rectsUrl]);
  const found = rects.filter((r) => r.found && r.rect);
  const notFound = rects.filter((r) => !r.found);
  return (
    <>
      <button
        type="button"
        className={`shot-btn ${expanded ? "shot-expanded" : "shot-collapsed"}`}
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        aria-label={expanded ? "collapse screenshot" : "expand screenshot to full size"}
        data-testid="shot-toggle"
      >
        <img
          src={artifact.url}
          alt={artifactLabel(artifact.kind)}
          onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
        />
        {/* Boxes map only on the natural-aspect expanded image. */}
        {expanded &&
          nat &&
          found.map((r, i) => (
            <span
              key={i}
              className="target-box"
              data-testid="target-box"
              title={r.selector}
              style={{
                left: `${(r.rect!.x / nat.w) * 100}%`,
                top: `${(r.rect!.y / nat.h) * 100}%`,
                width: `${(r.rect!.width / nat.w) * 100}%`,
                height: `${(r.rect!.height / nat.h) * 100}%`,
              }}
            />
          ))}
        <span className="shot-overlay">
          <span className="shot-cue">
            {expanded ? (
              <>
                <Minimize2 aria-hidden="true" /> Collapse
              </>
            ) : (
              <>
                <Maximize2 aria-hidden="true" /> Expand
              </>
            )}
          </span>
        </span>
      </button>
      {notFound.length > 0 && (
        <p className="muted target-note" data-testid="target-note">
          target not found on the page: {notFound.map((r) => r.selector).join(" · ")}
        </p>
      )}
    </>
  );
}

// The screencast of the check (#215). Rendered inline with native
// controls; the browser streams it from the artifact route. Opt-in
// capture, so it only appears when `--capture-video` recorded one.
export function VideoArtifact({ artifact }: { artifact: ArtifactRef }) {
  return (
    <video
      className="capture-video"
      data-testid="capture-video"
      src={artifact.url}
      controls
      preload="metadata"
    >
      <a href={artifact.url}>download video</a>
    </video>
  );
}

export function Artifacts({ artifacts }: { artifacts: CheckDetail["artifacts"] }) {
  // The target-rect is an overlay input for the screenshot (#214). Only
  // hide it from the list when a screenshot exists to overlay it onto —
  // otherwise (screenshot capture failed) keep it as its own row so the
  // evidence isn't lost.
  const hasScreenshot = artifacts.some((a) => isImageArtifact(a.kind, a.url));
  const rectsUrl = hasScreenshot
    ? artifacts.find((a) => a.kind === "capture/target-rect")?.url
    : undefined;
  const shown = hasScreenshot
    ? artifacts.filter((a) => a.kind !== "capture/target-rect")
    : artifacts;
  if (shown.length === 0) return null;
  return (
    <div className="panel">
      <h2>Artifacts</h2>
      {shown.map((artifact) => (
        <div className="artifact" key={`${artifact.session ?? ""}:${artifact.kind}:${artifact.id}`}>
          <p className="kv">
            <strong>{artifactLabel(artifact.kind)}</strong>{artifact.session && ` · ${artifact.session}`} ·{" "}
            <a href={artifact.url} target="_blank" rel="noreferrer">
              open<span className="muted"> ({artifact.id.slice(0, 12)}…)</span>
            </a>
          </p>
          {artifact.mask_counts &&
            Object.entries(artifact.mask_counts).map(([name, count]) => (
              <p className="muted" key={name}>
                [redacted:{name}] ×{count}
              </p>
            ))}
          {isImageArtifact(artifact.kind, artifact.url) && (
            <ScreenshotArtifact artifact={artifact} rectsUrl={artifact.session ? artifacts.find((a) => a.kind === "capture/target-rect" && a.session === artifact.session)?.url : rectsUrl} />
          )}
          {artifact.kind === "capture/network" && <HarTable url={artifact.url} />}
          {artifact.kind === "capture/dom" && <DomViewer url={artifact.url} />}
          {artifact.kind === "capture/video" && <VideoArtifact artifact={artifact} />}
        </div>
      ))}
    </div>
  );
}

function queryWith(
  current: URLSearchParams,
  changes: Record<string, string | undefined>,
): string {
  const next = new URLSearchParams(current);
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) next.delete(key);
    else next.set(key, value);
  }
  const query = next.toString();
  return query ? `?${query}` : "";
}

function ReplayView({
  check,
  selectedStep,
  selectedLabel,
  ambiguousSelection = false,
  stepNavigation,
  params,
}: {
  check: CheckDetail;
  selectedStep?: number;
  selectedLabel?: string;
  ambiguousSelection?: boolean;
  stepNavigation: ReadonlyMap<number, { key: string; label: string }>;
  params: URLSearchParams;
}) {
  const sessions = check.sessions ?? [];
  const replay = sessions.find((item) => item.steps.some((step) => step.step_index === selectedStep))
    ?? sessions.find((item) => item.session === params.get("session"))
    ?? sessions[0] ?? check.replay;
  const inspector = params.get("inspector") === "performance" ? "performance" : "network";
  const selected = selectedStep === undefined
    ? undefined
    : replay?.steps.find((step) => step.step_index === selectedStep);
  const frame = selected ?? replay?.steps.find((step) => step.screenshot);
  const [media, setMedia] = useState<"screenshot" | "video">("screenshot");
  const [videoDurationSec, setVideoDurationSec] = useState<number>();
  const [playbackStepIndex, setPlaybackStepIndex] = useState<number>();
  const videoRef = useRef<HTMLVideoElement>(null);
  const navigate = useNavigate();
  const videoStart = replay?.video?.started_ms ?? 0;
  const videoSpan = Math.max(
    1e-6,
    (replay?.video?.finished_ms ?? videoStart) - videoStart,
  );
  const stepToVideoSec = (ms: number) => Math.max(0, (ms - videoStart) / 1000);
  const stepToFraction = (ms: number) =>
    Math.min(1, Math.max(0, (ms - videoStart) / videoSpan));
  const markerFraction = (ms: number) => {
    if (videoDurationSec === undefined) return stepToFraction(ms);
    return Math.min(1, Math.max(0, stepToVideoSec(ms) / videoDurationSec));
  };
  const markerSteps = [...(replay?.steps ?? [])]
    .sort((a, b) => a.step_index - b.step_index)
    .map((step) => {
      const navigation = stepNavigation.get(step.step_index);
      return {
        ...step,
        key: navigation?.key ?? String(step.step_index),
        label: navigation?.label ?? String(step.step_index),
      };
    });
  const activeStepIndex = media === "video"
    ? playbackStepIndex ?? selectedStep
    : selectedStep;
  const activeLabel = activeStepIndex === undefined
    ? undefined
    : stepNavigation.get(activeStepIndex)?.label ??
      markerSteps.find((step) => step.step_index === activeStepIndex)?.label ??
      (activeStepIndex === selectedStep ? selectedLabel : undefined);

  useEffect(() => {
    setVideoDurationSec(undefined);
    setPlaybackStepIndex(undefined);
  }, [replay?.video?.artifact.url]);

  useEffect(() => {
    if (media === "video" && selected && videoRef.current && replay?.video) {
      videoRef.current.currentTime = stepToVideoSec(selected.started_ms);
      setPlaybackStepIndex(selected.step_index);
    }
  }, [media, replay?.video, selected, videoStart]);

  if (ambiguousSelection) {
    return (
      <div className="replay-empty" data-testid="replay-ambiguous">
        <p>Replay cannot distinguish {selectedLabel} from the other iterations.</p>
        <p className="muted">Open Steps to inspect this iteration’s recorded evidence.</p>
      </div>
    );
  }

  if (!replay) {
    return (
      <div className="replay-empty" data-testid="replay-unavailable">
        <p>Replay evidence is unavailable for this run.</p>
        <p className="muted">The recorded timeline and artifacts remain available in Steps.</p>
      </div>
    );
  }

  const windowStart = selected?.started_ms;
  const windowEnd = selected?.finished_ms;
  const inWindow = (start: number, duration = 0) =>
    windowStart === undefined ||
    windowEnd === undefined ||
    (start <= windowEnd && start + duration >= windowStart);
  const network = replay.network.filter((entry) => inWindow(entry.started_ms, entry.duration_ms));
  const performance = replay.performance.filter((entry) =>
    inWindow(entry.started_ms, entry.duration_ms),
  );
  const updatePlaybackStep = (video: HTMLVideoElement) => {
    const clockMs = videoStart + video.currentTime * 1000;
    let current: (typeof markerSteps)[number] | undefined;
    for (const step of markerSteps) {
      if (step.started_ms <= clockMs) current = step;
      else break;
    }
    setPlaybackStepIndex(current?.step_index);
  };
  const selectMarker = (step: (typeof markerSteps)[number]) => {
    if (videoRef.current) {
      videoRef.current.currentTime = stepToVideoSec(step.started_ms);
    }
    setPlaybackStepIndex(step.step_index);
    navigate({ search: queryWith(params, { step: step.key }) });
  };

  return (
    <div className="replay" data-testid="replay">
      {sessions.length > 0 && (
        <label>Session{" "}
          <select aria-label="Browser session" value={replay.session} onChange={(event) =>
            navigate({ search: queryWith(params, { session: event.target.value, step: undefined }) })}>
            {sessions.map((item) => <option key={item.session} value={item.session}>{item.session}</option>)}
          </select>
        </label>
      )}
      <section
        className={`replay-media${media === "video" ? " video-mode" : ""}`}
        aria-label="Replay media"
      >
        <div className="replay-toolbar">
          <span>
            {activeStepIndex === undefined
              ? "Whole check session"
              : `Step ${activeLabel ?? activeStepIndex}`}
          </span>
          <div role="group" aria-label="Replay media type">
            <button
              type="button"
              className={media === "screenshot" ? "on" : ""}
              onClick={() => setMedia("screenshot")}
              disabled={!frame?.screenshot}
            >
              Screenshot
            </button>
            {replay.video && (
              <button
                type="button"
                className={media === "video" ? "on" : ""}
                onClick={() => setMedia("video")}
              >
                Video
              </button>
            )}
          </div>
        </div>
        {media === "video" && replay.video ? (
          <>
            <video
              ref={videoRef}
              className="replay-video"
              src={replay.video.artifact.url}
              controls
              preload="metadata"
              onLoadedMetadata={(event) => {
                const duration = event.currentTarget.duration;
                setVideoDurationSec(Number.isFinite(duration) && duration > 0
                  ? duration
                  : undefined);
              }}
              onPlay={(event) => updatePlaybackStep(event.currentTarget)}
              onTimeUpdate={(event) => updatePlaybackStep(event.currentTarget)}
            />
            <div
              className="replay-step-timeline"
              data-testid="replay-step-timeline"
              role="group"
              aria-label="Video step timeline"
            >
              {markerSteps.map((step) => {
                const left = markerFraction(step.started_ms);
                const right = markerFraction(step.finished_ms);
                return (
                  <button
                    key={step.step_index}
                    type="button"
                    className={`replay-step-marker${
                      step.step_index === activeStepIndex ? " on" : ""
                    }`}
                    style={{
                      left: `${left * 100}%`,
                      width: `${Math.max(0, right - left) * 100}%`,
                    }}
                    aria-label={`Seek to step ${step.label}`}
                    aria-pressed={step.step_index === activeStepIndex}
                    title={`Seek to step ${step.label}`}
                    onClick={() => selectMarker(step)}
                  >
                    <span className="replay-step-tick" aria-hidden="true" />
                    <span className="replay-step-label">{step.label}</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : frame?.screenshot ? (
          <img
            className="replay-screenshot"
            src={frame.screenshot.url}
            alt={`Step ${selectedLabel ?? frame.step_index} screenshot`}
          />
        ) : (
          <p className="replay-no-frame">
            {frame?.frame_error
              ? "The post-step browser frame could not be captured."
              : "No browser frame exists for this selection."}
          </p>
        )}
      </section>

      <section className="replay-inspector">
        <nav role="tablist" aria-label="Replay inspector" className="replay-inspector-tabs">
          {(["network", "performance"] as const).map((name) => (
            <Link
              key={name}
              to={{ search: queryWith(params, { inspector: name }) }}
              role="tab"
              aria-selected={inspector === name}
              className={inspector === name ? "on" : ""}
            >
              {name[0].toUpperCase() + name.slice(1)}
            </Link>
          ))}
        </nav>
        {inspector === "network" ? (
          network.length === 0 ? (
            <p className="muted">No network entries recorded for this selection.</p>
          ) : (
            <div className="replay-table-wrap">
              <table className="replay-table" data-testid="replay-network">
                <thead>
                  <tr><th>Method</th><th>URL</th><th>Status</th><th>Time</th></tr>
                </thead>
                <tbody>
                  {network.map((entry, index) => (
                    <tr key={`${entry.started_ms}-${index}`}>
                      <td>{entry.method}</td>
                      <td title={entry.url}>{entry.url}</td>
                      <td>{entry.status}</td>
                      <td>{entry.duration_ms.toFixed(1)} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : performance.length === 0 ? (
          <p className="muted">
            Performance metrics are unknown for this selection; no score or threshold is inferred.
          </p>
        ) : (
          <div className="replay-table-wrap">
            <table className="replay-table" data-testid="replay-performance">
              <thead>
                <tr><th>Kind</th><th>Observation</th><th>Start</th><th>Value</th></tr>
              </thead>
              <tbody>
                {performance.map((entry, index) => (
                  <tr key={`${entry.kind}-${entry.name}-${index}`}>
                    <td>{entry.kind}</td>
                    <td>{entry.name}</td>
                    <td>{entry.started_ms.toFixed(1)} ms</td>
                    <td>
                      {entry.value === undefined
                        ? entry.duration_ms > 0
                          ? `${entry.duration_ms.toFixed(1)} ms`
                          : "recorded"
                        : `${entry.value.toFixed(2)}${entry.unit ? ` ${entry.unit}` : ""}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function CheckPage() {
  const { runId = "", pair = "" } = useParams();
  // The check evidence renders inside the `/run/:runId` layout's run tree,
  // with this check's node active in the rail. No back link — the rail
  // (and the breadcrumb) carry the way back.
  return <CheckEvidence runId={runId} pair={pair} />;
}

function StepSelectionSync({
  surfaceRef,
  params,
  selectedStep,
  selectedNodeKey,
  selectedFromScroll,
  lifecycleSelected,
  stepNavigation,
  view,
  onScrollSelection,
}: {
  surfaceRef: RefObject<HTMLDivElement | null>;
  params: URLSearchParams;
  selectedStep?: number;
  selectedNodeKey?: string;
  // True when the *current* selection was produced by scroll-sync (below)
  // rather than navigation (rail click / keyboard / deep link) — see #525.
  selectedFromScroll: boolean;
  lifecycleSelected: boolean;
  stepNavigation: ReadonlyMap<string, { key: string; label: string; stepIndex: number }>;
  view: "steps" | "replay";
  onScrollSelection: (key: string) => void;
}) {
  const navigate = useNavigate();
  const syncing = useRef(false);
  const stepParam = params.get("step") ?? undefined;

  useLayoutEffect(() => {
    if (view !== "steps" || selectedStep === undefined) return;
    // Read, not depended on: a scroll-originated selection must not move
    // the scroller (that's the #525 jump), but `selectedFromScroll` flips
    // back to false a tick later — once the caller clears its scroll-key
    // state — without selectedStep/selectedNodeKey changing. Putting it in
    // the dependency array would re-run this effect on that later render
    // and reproduce the jump it exists to prevent, so it's only read from
    // the closure of the render that actually changed the selection.
    if (selectedFromScroll) return;
    const surface = surfaceRef.current;
    const scroller = surface?.closest(".run-results-detail") as HTMLElement | null;
    const target = surface?.querySelector<HTMLElement>(`[data-step-node="${selectedNodeKey}"]`)
      ?? surface?.querySelector<HTMLElement>(`[data-step-index="${selectedStep}"]`);
    if (!surface || !scroller || !target) return;
    for (let parent = target.parentElement; parent && parent !== surface; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
    const stickyOffset = Number.parseFloat(
      getComputedStyle(surface).getPropertyValue("--check-context-height"),
    ) || 0;
    syncing.current = true;
    if (typeof scroller.scrollTo !== "function") {
      syncing.current = false;
      return;
    }
    scroller.scrollTo({
      top: scroller.scrollTop + target.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top - stickyOffset,
      behavior: "auto",
    });
    requestAnimationFrame(() => { syncing.current = false; });
  }, [selectedStep, selectedNodeKey, surfaceRef, view]);

  useEffect(() => {
    if (view !== "steps" || lifecycleSelected) return;
    const surface = surfaceRef.current;
    const scroller = surface?.closest(".run-results-detail") as HTMLElement | null;
    if (!surface || !scroller) return;
    const onScroll = () => {
      if (syncing.current) return;
      const stickyOffset = Number.parseFloat(
        getComputedStyle(surface).getPropertyValue("--check-context-height"),
      ) || 0;
      const threshold = scroller.getBoundingClientRect().top + stickyOffset + 1;
      const groups = [...surface.querySelectorAll<HTMLElement>("[data-step-index]")].filter((group) => {
        for (let parent = group.parentElement; parent && parent !== surface; parent = parent.parentElement) {
          if (parent instanceof HTMLDetailsElement && !parent.open) return false;
        }
        return true;
      });
      const visible = [...groups].reverse().find(
        (group) => group.getBoundingClientRect().top <= threshold,
      ) ?? groups[0];
      const key = visible?.dataset.stepNode
        ? stepNavigation.get(visible.dataset.stepNode)?.key
        : [...stepNavigation.values()].find((item) => item.stepIndex === Number(visible?.dataset.stepIndex))?.key;
      if (key && key !== stepParam) {
        onScrollSelection(key);
        navigate({ search: queryWith(params, { step: key }) }, { replace: true });
      }
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [lifecycleSelected, navigate, onScrollSelection, params, stepNavigation, stepParam, surfaceRef, view]);

  return null;
}

function CheckEvidence({ runId, pair }: { runId: string; pair: string }) {
  const [check, setCheck] = useState<CheckDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const contextRef = useRef<HTMLDivElement>(null);
  const [rawExpandedSteps, setRawExpandedSteps] = useState<Set<number | string>>(
    () => new Set(),
  );
  const [scrollSelectedKey, setScrollSelectedKey] = useState<string>();

  useEffect(() => {
    const [criterionId, checkId] = pair.split("::", 2);
    if (!criterionId || !checkId) {
      setError(`bad check reference: ${pair}`);
      return;
    }
    // The previous check stays on screen until this one resolves (#694):
    // no "Loading…" swap between rail clicks. `live` drops a response
    // that a later selection has overtaken.
    let live = true;
    fetchCheck(runId, criterionId, checkId).then(
      (detail) => {
        if (!live) return;
        setCheck(detail);
        setError(null);
      },
      (e) => live && setError(String(e)),
    );
    return () => {
      live = false;
    };
  }, [runId, pair]);

  useEffect(() => setRawExpandedSteps(new Set()), [runId]);

  useLayoutEffect(() => {
    const surface = surfaceRef.current;
    const context = contextRef.current;
    if (surface === null || context === null) return;
    const updateHeight = () => {
      surface.style.setProperty("--check-context-height", `${context.offsetHeight}px`);
    };
    updateHeight();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateHeight);
    observer.observe(context);
    return () => observer.disconnect();
  }, [check]);

  const vd = useVd();
  const [params] = useSearchParams();
  const stepParam = params.get("step") ?? undefined;
  const lifecycleParam = params.get("lifecycle");
  const assertionParam = params.get("assertion");
  useLayoutEffect(() => {
    if (!check || !assertionParam || !/^a\d+$/.test(assertionParam)) return;
    const surface = surfaceRef.current;
    const target = surface?.querySelector<HTMLElement>(`[data-assertion-key="${assertionParam}"]`);
    if (!target) return;
    for (let parent = target.parentElement; parent && parent !== surface; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
    target.scrollIntoView?.({ block: "start" });
  }, [check, assertionParam]);
  useEffect(() => {
    if (!check || !lifecycleParam) return;
    const target = document.getElementById(`lifecycle-${lifecycleParam}`);
    target?.scrollIntoView?.({ block: "start" });
  }, [check, lifecycleParam]);
  const selectedFromScroll = stepParam !== undefined && stepParam === scrollSelectedKey;

  useEffect(() => {
    if (selectedFromScroll) setScrollSelectedKey(undefined);
  }, [selectedFromScroll]);

  if (error) return <p className="error">{error}</p>;
  if (check === null) return <p className="muted">Loading…</p>;

  // The authored intent for this check + its criterion, from the recorded
  // VD snapshot (#302) — *what* this check verifies, not just its id.
  const checkDesc = vd?.check(check.criterion_id, check.check_id)?.description;
  const critDesc = vd?.criterion(check.criterion_id)?.description;
  const stepNodes = groupTimeline(check.timeline).filter((node) => node.kind === "step");
  const stepNavigation = new Map(stepNodes.map((node) => [node.key, { ...navigationForStep(node, vd, check.criterion_id, check.check_id), stepIndex: node.stepIndex }]));
  const firstProblemStep = stepNodes.find((node) => stepStatus(node).failed);
  const problemStepKey = firstProblemStep && stepNavigation.get(firstProblemStep.key)?.key;
  const selectedNode = stepNodes.find((node) => stepParam !== undefined &&
    stepNavigation.get(node.key)?.key === stepParam);
  const selectedStep = selectedNode?.stepIndex;
  const selectedLabel = selectedNode ? stepNavigation.get(selectedNode.key)?.label : undefined;
  // Replay's existing wire identifies frames by step_index alone. Do not assign
  // one iteration's label to another iteration's frame when indices repeat.
  const indexCounts = new Map<number, number>();
  for (const node of stepNodes) indexCounts.set(node.stepIndex, (indexCounts.get(node.stepIndex) ?? 0) + 1);
  const replayNavigation = new Map(stepNodes.filter((node) => indexCounts.get(node.stepIndex) === 1)
    .map((node) => [node.stepIndex, navigationForStep(node, vd, check.criterion_id, check.check_id)]));
  const view = params.get("view") === "replay" ? "replay" : "steps";

  const setRawExpanded = (stepIndex: number | string, expanded: boolean) => {
    setRawExpandedSteps((current) => {
      const next = new Set(current);
      if (expanded) next.add(stepIndex);
      else next.delete(stepIndex);
      return next;
    });
  };

  // Setup, steps and teardown share one wrapper so the bottom runway
  // (`.run-detail-runway`, styles.css) follows the last section rather
  // than sitting between the steps and the teardown (#694).
  return (
    <div
      className="run-detail-runway"
      data-testid="check-evidence"
      aria-busy={`${check.criterion_id}::${check.check_id}` !== pair}
    >
      <LifecycleSections blocks={(check.lifecycle ?? []).filter((block) => block.phase === "setup")} />
      <div ref={surfaceRef} className="run-detail-surface">
        <StepSelectionSync
          surfaceRef={surfaceRef}
          params={params}
          selectedStep={selectedStep}
          selectedNodeKey={selectedNode?.key}
          selectedFromScroll={selectedFromScroll}
          lifecycleSelected={Boolean(lifecycleParam || assertionParam)}
          stepNavigation={stepNavigation}
          view={view}
          onScrollSelection={setScrollSelectedKey}
        />
        <div ref={contextRef} className="check-context mb-3 border-b bg-background/95 pb-3 backdrop-blur md:sticky md:top-0 md:z-20 md:-ml-4 md:pl-4">
          <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold">
            <span>{check.criterion_id}</span>
            <span className="text-muted-foreground">/</span>
            <span>{check.check_id}</span>
            <VerdictBadge verdict={check.verdict} />
          </h2>
          {checkDesc && <p className="check-intent" data-testid="check-intent">{checkDesc}</p>}
          {critDesc && (
            <p className="kv crit-intent">
              <span className="muted">{check.criterion_id}: </span>
              {critDesc}
            </p>
          )}
          <nav className="check-view-tabs" role="tablist" aria-label="Check evidence views">
            <Link
              to={{ search: queryWith(params, { view: undefined }) }}
              role="tab"
              aria-selected={view === "steps"}
            >
              Steps
            </Link>
            <Link
              to={{ search: queryWith(params, { view: "replay" }) }}
              role="tab"
              aria-selected={view === "replay"}
            >
              Replay
            </Link>
          </nav>
        </div>
        {view === "steps" ? (
          <>
            <div className="check-overview">
              <div className="min-w-0 space-y-3">
                <CheckSummary detail={check} />
                {problemStepKey && (
                  <Link
                    to={{ search: queryWith(params, { step: problemStepKey, assertion: undefined, lifecycle: undefined }) }}
                    className="inline-flex min-h-11 items-center rounded-md border bg-card px-3 text-brand hover:underline"
                  >
                    Inspect recorded step
                  </Link>
                )}
              </div>
              <CheckAssertions
                detail={check}
                assertionHref={(key) => queryWith(params, { assertion: key, step: undefined, lifecycle: undefined })}
              />
            </div>
            <section aria-label="Recorded steps" className="mb-4 min-w-0 rounded-xl border bg-card p-4">
              <h3 className="mb-3 text-lg font-semibold">Recorded steps</h3>
              <Timeline
                events={check.timeline}
                artifacts={check.artifacts}
                selectedStep={selectedStep}
                selectedNodeKey={selectedNode?.key}
                selectedFromScroll={selectedFromScroll}
                rawExpandedSteps={rawExpandedSteps}
                onRawExpandedChange={setRawExpanded}
              />
            </section>
          </>
        ) : (
          <ReplayView
            check={check}
            selectedStep={selectedStep}
            selectedLabel={selectedLabel}
            ambiguousSelection={selectedStep !== undefined && !replayNavigation.has(selectedStep)}
            stepNavigation={replayNavigation}
            params={params}
          />
        )}
        <CheckMetadata detail={check} />
      </div>
      <LifecycleSections blocks={(check.lifecycle ?? []).filter((block) => block.phase === "teardown")} />
    </div>
  );
}
