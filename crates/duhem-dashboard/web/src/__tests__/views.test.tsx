// Component tests (#86): runs list (empty / one / many), timeline
// ordering, artifact rendering.

import type { ReactElement } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import RunsList, { matchesFilters, triageRank } from "../views/RunsList";
import { Breadcrumbs, crumbsFor } from "../components/layout/Breadcrumbs";
import { publishRunBreadcrumbDetail } from "../run-breadcrumb";
import {
  Artifacts,
  CheckSummary,
  DomViewer,
  HarTable,
  ScreenshotArtifact,
  SpanChain,
  Timeline,
} from "../views/CheckPage";
import type { RunStatus, RunsListEntry, TraceEvent } from "../api";

function renderRuns(ui: ReactElement, path = "/runs") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      {ui}
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  publishRunBreadcrumbDetail("01M7M0E6AAAAAAAAAAAAAAAAAB", null);
  vi.unstubAllGlobals();
});

function stubRuns(entries: RunsListEntry[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(entries), { status: 200 })),
  );
}

function leaf(
  id: string,
  verdict: string | null,
  status: RunStatus = "finished",
): RunsListEntry {
  return {
    run_id: id,
    verification: "login",
    run_number: 1,
    started_at: "2026-06-10T10:00:00.000Z",
    duration_ms: 1234,
    verdict,
    kind: "leaf",
    status,
  };
}

describe("RunsList", () => {
  it("fetches only the current page and follows its continuation with filters", async () => {
    const path = "api/runs.json?repo=example%2Fapp";
    const olderPath = `${path}&cursor=older`;
    const fetch = vi.fn(async (target: string) => {
      const entries = target === olderPath ? [leaf("older", "fail")] : [leaf("newest", "pass")];
      return new Response(JSON.stringify(entries.map((entry) => ({
        ...entry, target_repo: "example/app",
      }))), {
        headers: target === path ? { Link: `</${olderPath}>; rel="next"` } : {},
      });
    });
    vi.stubGlobal("fetch", fetch);

    renderRuns(<RunsList />, "/runs?repo=example%2Fapp");
    expect(await screen.findByTitle("newest")).toBeTruthy();
    expect(fetch.mock.calls.map(([target]) => target)).toEqual([path]);
    fireEvent.click(screen.getByRole("button", { name: "Older runs" }));
    expect(await screen.findByTitle("older")).toBeTruthy();
    expect(screen.queryByTitle("newest")).toBeNull();
    expect(fetch.mock.calls.map(([target]) => target)).toEqual([path, olderPath]);
  });

  it("filters CI context on top-level runs before showing descendants", async () => {
    stubRuns([
      {
        ...leaf("matching-root", "pass"),
        target_repo: "github.com/acme/app",
        branch: "feature/login",
        pr: "42",
        kind: "run-set",
        children: [leaf("matching-child", "pass")],
      },
      {
        ...leaf("other-root", "pass"),
        branch: "main",
        kind: "run-set",
        children: [{ ...leaf("other-child", "pass"), branch: "feature/login", pr: "42" }],
      },
    ]);
    renderRuns(<RunsList />, "/runs?repo=github.com%2Facme%2Fapp&branch=feature%2Flogin&pr=42");
    expect(await screen.findByTitle("matching-root")).toBeTruthy();
    expect(screen.getByTitle("matching-child")).toBeTruthy();
    expect(screen.queryByTitle("other-root")).toBeNull();
    expect(screen.queryByTitle("other-child")).toBeNull();
    fireEvent.change(screen.getByRole("textbox", { name: "PR" }), { target: { value: "99" } });
    expect(await screen.findByText("No runs match the filters")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(await screen.findByTitle("other-root")).toBeTruthy();
  });

  it("renders the empty state", async () => {
    stubRuns([]);
    renderRuns(<RunsList />);
    await waitFor(() => expect(screen.getByText(/No runs/)).toBeTruthy());
  });

  it("renders a single leaf row", async () => {
    stubRuns([leaf("01JRUNA", "pass")]);
    const { container } = renderRuns(<RunsList />);
    await waitFor(() => expect(screen.getByTitle("01JRUNA")).toBeTruthy());
    // The verdict renders as a shadcn Badge carrying the verdict text.
    const badges = [...container.querySelectorAll('[data-slot="badge"]')];
    expect(badges.some((badge) => badge.textContent === "pass")).toBe(true);
  });

  it("labels each run by its per-verification number, the ULID in its tooltip (#694)", async () => {
    stubRuns([
      { ...leaf("01M7M0E6AAAAAAAAAAAAAAAAAB", "fail"), run_number: 28, started_at: "2026-06-11T10:00:00.000Z" },
      { ...leaf("01M7M0E6AAAAAAAAAAAAAAAAAA", "pass"), run_number: 27 },
    ]);
    renderRuns(<RunsList />);
    const latest = await screen.findByRole("link", { name: "#28" });
    expect(latest.getAttribute("title")).toBe("01M7M0E6AAAAAAAAAAAAAAAAAB");
    // URLs keep the ULID; the number is display only.
    expect(latest.getAttribute("href")).toBe("/run/01M7M0E6AAAAAAAAAAAAAAAAAB");
    expect(screen.getByRole("link", { name: "#27" }).getAttribute("title")).toBe(
      "01M7M0E6AAAAAAAAAAAAAAAAAA",
    );
    expect(screen.queryByText("01M7M0E6AAAAAAAAAAAAAAAAAB")).toBeNull();
    expect(
      screen.getAllByRole("button", { name: "Copy run ID" }).map((button) => button.getAttribute("data-run-id")),
    ).toEqual(["01M7M0E6AAAAAAAAAAAAAAAAAB", "01M7M0E6AAAAAAAAAAAAAAAAAA"]);
  });

  it("defaults to a flat newest-first view including run-set leaves", async () => {
    stubRuns([
      {
        ...leaf("login", "fail"),
        kind: "run-set",
        children: [leaf("01JRUNA", "pass"), leaf("01JRUNB", "fail")],
      },
      leaf("01JRUNC", null, "running"),
    ]);
    const { container } = renderRuns(<RunsList />);
    await waitFor(() => expect(screen.getByTitle("01JRUNC")).toBeTruthy());
    expect(screen.getByTitle("01JRUNA")).toBeTruthy();
    expect(screen.getByTitle("01JRUNB")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Expand" })).toBeNull();
    // Lifecycle is a separate badge from the absent verdict.
    const badges = [...container.querySelectorAll('[data-slot="badge"]')];
    expect(badges.some((b) => b.textContent?.trim() === "running")).toBe(true);
  });

  it("preserves the collapsible server grouping in By verification", async () => {
    stubRuns([
      {
        ...leaf("login", "fail"),
        kind: "run-set",
        children: [leaf("01JRUNA", "pass"), leaf("01JRUNB", "fail")],
      },
    ]);
    renderRuns(<RunsList />, "/runs?view=verification");
    const expand = await screen.findByRole("button", { name: "Expand" });
    expect(screen.queryByTitle("01JRUNA")).toBeNull();
    fireEvent.click(expand);
    expect(screen.getByTitle("01JRUNA")).toBeTruthy();
  });

  it("renders recorded lineage recursively", async () => {
    const invocation = {
      ...leaf("invocation-child", "pass"),
      origin: "invocation" as const,
    };
    const suite = {
      ...leaf("suite-child", null),
      kind: "run-set" as const,
      origin: "suite" as const,
      children: [invocation],
    };
    stubRuns([
      {
        ...leaf("root-run", null),
        kind: "run-set",
        children: [suite],
      },
    ]);
    renderRuns(<RunsList />, "/runs?view=verification");

    fireEvent.click(await screen.findByRole("button", { name: "Expand" }));
    expect(screen.getByTitle("suite-child")).toBeTruthy();
    expect(screen.queryByTitle("invocation-child")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Expand" }));
    expect(screen.getByTitle("invocation-child")).toBeTruthy();
    expect(screen.getByText("invocation")).toBeTruthy();
  });

  it("orders the Triage view by running, failed, then inconclusive", async () => {
    stubRuns([
      leaf("pass-run", "pass"),
      leaf("inc-run", "inconclusive:timeout"),
      leaf("fail-run", "fail"),
      leaf("live-run", null, "running"),
    ]);
    const { container } = renderRuns(<RunsList />, "/runs?view=triage");
    await screen.findByTestId("triage-view");
    const firstTable = container.querySelector('[aria-label="Runs needing attention"]');
    const ids = [...(firstTable?.querySelectorAll("tbody a[href*='/run/'][title]") ?? [])].map(
      (link) => link.getAttribute("title"),
    );
    expect(ids).toEqual(["live-run", "fail-run", "inc-run"]);
    expect(screen.getByRole("region", { name: "Passing history" })).toBeTruthy();
  });

  it("switches view without dropping filters from the URL state", async () => {
    stubRuns([leaf("01JRUNA", "pass")]);
    renderRuns(
      <RunsList />,
      "/runs?verification=login&verdict=pass&from=2026-06-01",
    );
    const triage = await screen.findByRole("button", { name: "Triage" });
    fireEvent.click(triage);
    expect(triage.getAttribute("aria-pressed")).toBe("true");
    expect((screen.getByLabelText("verification") as HTMLElement).textContent).toContain(
      "login",
    );
    expect(screen.getByRole("button", { name: "pass" }).getAttribute("data-variant")).toBe(
      "default",
    );
    expect((screen.getByLabelText("from") as HTMLInputElement).value).toBe("2026-06-01");
  });
});

describe("crumbsFor", () => {
  it("names the run crumb by verification and number once the list knows it (#694)", () => {
    const child = { ...leaf("01JCHILD", "pass"), verification: "signup", run_number: 4 };
    const runs = [{ ...leaf("01JROOT", "pass"), kind: "run-set" as const, children: [child] }];
    expect(crumbsFor("/run/01JCHILD/check/AC-1%3A%3AAC-1.1", runs)[1]).toEqual({
      label: "signup #4",
      title: "01JCHILD",
      to: "/run/01JCHILD",
    });
    expect(crumbsFor("/run/01JROOT", runs)[1]).toEqual({ label: "login #1", title: "01JROOT" });
    // Before either source loads, the crumb stays neutral and does not expose a ULID prefix.
    expect(crumbsFor("/run/01M7M0E6AAAAAAAAAAAAAAAAAB")[1].label).toBe("Run");
    expect(crumbsFor("/run/01M7M0E6AAAAAAAAAAAAAAAAAB", [])[1].label).toBe("Run");
    expect(crumbsFor("/run/01M7M0E6AAAAAAAAAAAAAAAAAB", [], {
      verification: "signup",
      run_number: 4,
    })[1].label).toBe("signup #4");
  });
});

describe("Breadcrumbs run detail subscription", () => {
  it("shows the published run detail and returns to Run when it clears", () => {
    const runId = "01M7M0E6AAAAAAAAAAAAAAAAAB";
    render(
      <MemoryRouter initialEntries={[`/run/${runId}`]}>
        <Breadcrumbs />
      </MemoryRouter>,
    );

    expect(screen.getByText("Run")).toBeTruthy();
    act(() => publishRunBreadcrumbDetail(runId, { verification: "signup", run_number: 4 }));
    expect(screen.getByText("signup #4")).toBeTruthy();

    act(() => publishRunBreadcrumbDetail(runId, null));
    expect(screen.getByText("Run")).toBeTruthy();
  });
});

describe("matchesFilters", () => {
  it("separates verdict-family and lifecycle filters", () => {
    expect(matchesFilters(leaf("a", "pass"), "", ["pass"], [], "", "")).toBe(true);
    expect(matchesFilters(leaf("a", "fail"), "", ["pass"], [], "", "")).toBe(false);
    expect(
      matchesFilters(
        leaf("a", "inconclusive:timeout"),
        "",
        ["inconclusive"],
        [],
        "",
        "",
      ),
    ).toBe(true);
    expect(
      matchesFilters(leaf("a", null, "running"), "", ["live"], [], "", ""),
    ).toBe(false);
    expect(
      matchesFilters(leaf("a", null, "running"), "", [], ["running"], "", ""),
    ).toBe(true);
  });

  it("filters by verification and date range", () => {
    expect(matchesFilters(leaf("a", "pass"), "login", [], [], "", "")).toBe(true);
    expect(matchesFilters(leaf("a", "pass"), "other", [], [], "", "")).toBe(false);
    expect(
      matchesFilters(leaf("a", "pass"), "", [], [], "2026-06-01", "2026-06-30"),
    ).toBe(true);
    expect(matchesFilters(leaf("a", "pass"), "", [], [], "2026-06-11", "")).toBe(
      false,
    );
  });
});

describe("triageRank", () => {
  it("prioritizes running, failed, and inconclusive ahead of pass", () => {
    expect(triageRank(leaf("live", null, "running"))).toBe(0);
    expect(triageRank(leaf("fail", "fail"))).toBe(1);
    expect(triageRank(leaf("inc", "inconclusive:timeout"))).toBe(2);
    expect(triageRank(leaf("pass", "pass"))).toBe(3);
  });

  it("keeps pending runs in the needs-attention group", () => {
    expect(triageRank(leaf("pending", null))).toBe(2);
  });
});

describe("CheckSummary", () => {
  it("separates each failed assertion into expected and observed values", () => {
    render(
      <CheckSummary
        detail={{
          criterion_id: "AC-1",
          check_id: "AC-1.1",
          verdict: "fail",
          spans: [],
          artifacts: [],
          timeline: [
            {
              seq: 1,
              ts: "t",
              kind: "assertion_evaluated",
              state: "fail",
              detail:
                'expected text "component" to be visible within 60s, but it never appeared',
            },
          ],
        }}
      />,
    );
    const summary = screen.getByTestId("check-summary");
    expect(summary.textContent).toContain("Assertion 1");
    expect(summary.textContent).toContain("Expected");
    expect(summary.textContent).toContain('text "component" to be visible within 60s');
    expect(summary.textContent).toContain("Observed");
    expect(summary.textContent).toContain("it never appeared");
  });
});

describe("Timeline", () => {
  it("renders a step-less check's assertion expression, state, and detail (#490)", () => {
    const events: TraceEvent[] = [
      {
        seq: 1,
        ts: "2026-01-01T00:00:00.000Z",
        kind: "assertion_evaluated",
        check_id: "AC-1.1",
        assertion_index: 0,
        state: "fail",
        expr: '$runtime.format("{}", "a") == "a1"',
        detail: 'actual "a", expected "a1"',
      },
      {
        seq: 2,
        ts: "2026-01-01T00:00:00.010Z",
        kind: "check_finished",
        criterion_id: "AC-1",
        check_id: "AC-1.1",
        verdict: "fail",
      },
    ];

    const { container, getByTestId } = render(<Timeline events={events} />);
    expect(container.querySelectorAll('[data-testid="step-group"]')).toHaveLength(0);
    expect(container.querySelector(".ev-label")?.textContent).toBe("assertion failed");
    expect(getByTestId("assert-expr").textContent).toContain(
      '$runtime.format("{}", "a") == "a1"',
    );
    expect(getByTestId("assert-cmp").textContent).toContain('"a"');
    expect(getByTestId("assert-cmp").textContent).toContain('"a1"');
    expect([...container.querySelectorAll(".ev-label")].map((el) => el.textContent)).toEqual([
      "assertion failed",
      "verdict: fail",
    ]);
  });

  it("groups expanded steps under their recorded flow invocation", () => {
    const flow = { name: "sign_in", invocation: "login", inner_index: 0 };
    const events: TraceEvent[] = [
      {
        seq: 1,
        ts: "2026-01-01T00:00:00.000Z",
        kind: "step_started",
        criterion_id: "AC-1",
        check_id: "AC-1.1",
        step_index: 0,
        uses: "ui/type",
        flow,
      },
      {
        seq: 2,
        ts: "2026-01-01T00:00:00.010Z",
        kind: "step_finished",
        step_index: 0,
        outcome: "ok",
      },
      {
        seq: 3,
        ts: "2026-01-01T00:00:00.020Z",
        kind: "step_started",
        criterion_id: "AC-1",
        check_id: "AC-1.1",
        step_index: 1,
        uses: "ui/click",
        flow: { ...flow, inner_index: 1 },
      },
      {
        seq: 4,
        ts: "2026-01-01T00:00:00.030Z",
        kind: "step_finished",
        step_index: 1,
        outcome: "ok",
      },
      {
        seq: 5,
        ts: "2026-01-01T00:00:00.040Z",
        kind: "step_started",
        step_index: 2,
        uses: "ui/assert-url",
      },
      {
        seq: 6,
        ts: "2026-01-01T00:00:00.050Z",
        kind: "step_finished",
        step_index: 2,
        outcome: "ok",
      },
    ];

    const { container, getByTestId } = render(<Timeline events={events} />);
    const group = getByTestId("flow-group");
    expect(group.getAttribute("data-flow-invocation")).toBe("login");
    expect(group.getAttribute("data-flow-name")).toBe("sign_in");
    expect(group.textContent).toContain("login");
    expect(group.querySelectorAll('[data-testid="step-group"]')).toHaveLength(2);
    expect(container.querySelectorAll(':scope > ol.timeline > [data-testid="step-group"]'))
      .toHaveLength(1);
  });

  it("renders a gated step as skipped from its execution trace", () => {
    const events: TraceEvent[] = [
      {
        seq: 1,
        ts: "2026-01-01T00:00:00.000Z",
        kind: "step_started",
        step_index: 1,
        uses: "ui/click",
        with: { role: "button", name: "Cleanup" },
      },
      {
        seq: 2,
        ts: "2026-01-01T00:00:00.010Z",
        kind: "step_finished",
        step_index: 1,
        outcome: { skipped: { reason: "blocked by failed step `login`" } },
      },
    ];
    const { container, getByTestId } = render(<Timeline events={events} />);
    const group = getByTestId("step-group");
    expect(group.className).toContain("tone-skipped");
    expect(group.className).not.toContain("tone-fail");
    expect(getByTestId("step-outcome").textContent).toBe("skipped");
    expect(container.querySelector(".ev-glyph-skipped")).not.toBeNull();
  });

  it("renders each event as a legible row in trace order, raw one click away", () => {
    const events: TraceEvent[] = [
      {
        seq: 4,
        ts: "2026-01-01T00:00:00.000Z",
        kind: "step_started",
        step_index: 0,
        uses: "ui/navigate",
        layer: "ui",
        with: { url: "http://x/" },
      },
      {
        seq: 45,
        ts: "2026-01-01T00:00:00.500Z",
        kind: "step_finished",
        step_index: 0,
        outcome: "ok",
      },
      {
        seq: 5,
        ts: "2026-01-01T00:00:01.000Z",
        kind: "assertion_evaluated",
        check_id: "AC-1.1",
        assertion_index: 0,
        state: "fail",
        detail: "actual false, expected true",
        expr: "$steps.load.outputs.ok == true",
      },
      {
        seq: 6,
        ts: "2026-01-01T00:00:01.100Z",
        kind: "check_finished",
        check_id: "AC-1.1",
        verdict: "fail",
      },
    ];
    const { container } = render(<Timeline events={events} />);
    // The step folds into a group; check-level events stay standalone,
    // legible labels in trace order. The step's full detail (started +
    // finished, each with its raw toggle) lives inside the group, so
    // we scope the top-level assertion to rows outside `.step-inner`.
    expect(container.querySelectorAll('[data-testid="step-group"]')).toHaveLength(1);
    const labels = [...container.querySelectorAll(".ev-label")]
      .filter((el) => !el.closest(".step-inner"))
      .map((el) => el.textContent);
    expect(labels).toEqual(["ui/navigate #0", "assertion failed", "verdict: fail"]);
    // The failing assertion row surfaces its recorded operands as an
    // expected/actual pair (not a raw sentence) and carries the fail tone.
    const cmp = container.querySelector(".ev.tone-fail [data-testid='assert-cmp']");
    expect(cmp?.textContent).toContain("false"); // actual
    expect(cmp?.textContent).toContain("true"); // expected
    // And it surfaces *what was asserted* — the recorded rule (#284).
    expect(
      container.querySelector(".ev.tone-fail [data-testid='assert-expr']")?.textContent,
    ).toContain("$steps.load.outputs.ok == true");
    // Raw JSON is preserved behind a per-row <details> toggle on the
    // standalone events.
    const raws = [...container.querySelectorAll(".ev-raw pre")];
    expect(raws.length).toBeGreaterThanOrEqual(2);
    expect(raws.some((p) => p.textContent?.includes("actual false"))).toBe(true);
  });

  it("shows a step's own duration, not the gap since the previous event (#433 / #503)", () => {
    const events: TraceEvent[] = [
      {
        seq: 1,
        ts: "2026-01-01T00:00:00.000Z",
        kind: "step_started",
        step_index: 0,
        uses: "ui/navigate",
      },
      { seq: 2, ts: "2026-01-01T00:00:00.010Z", kind: "step_finished", step_index: 0, outcome: "ok" },
      // The step this bug is about: it starts a mere 92ms after the
      // previous event, then doesn't finish for 90s.
      {
        seq: 3,
        ts: "2026-01-01T00:00:00.102Z",
        kind: "step_started",
        step_index: 1,
        uses: "ui/assert-element",
        with: { timeout: "90s" },
      },
      {
        seq: 4,
        ts: "2026-01-01T00:01:30.102Z",
        kind: "step_finished",
        step_index: 1,
        outcome: "timeout",
      },
      // A standalone (non-step) event, 1s after the timed-out step —
      // its column keeps meaning "since the previous event".
      { seq: 5, ts: "2026-01-01T00:01:31.102Z", kind: "check_finished", verdict: "fail" },
    ];
    const { container } = render(<Timeline events={events} />);
    const stepTimes = [...container.querySelectorAll('[data-testid="step-time"]')].map(
      (el) => el.textContent,
    );
    // The regression: this must read the step's own 90s span, never the
    // 92ms gap before it started.
    expect(stepTimes).toEqual(["10ms", "90.0s"]);
    expect(stepTimes).not.toContain("+92ms");
    expect(stepTimes.every((t) => !t?.startsWith("+"))).toBe(true);
    // The step row's title carries the two instants it spans.
    const secondStepTime = container.querySelectorAll('[data-testid="step-time"]')[1];
    expect(secondStepTime.getAttribute("title")).toBe(
      "2026-01-01T00:00:00.102Z → 2026-01-01T00:01:30.102Z",
    );
    // The standalone verdict row is not a step group, and keeps the
    // previous-event delta — a different column, a different question.
    const verdictRow = [...container.querySelectorAll(".ev-label")]
      .find((el) => el.textContent === "verdict: fail")
      ?.closest("li");
    expect(verdictRow?.querySelector(".ev-time")?.textContent).toBe("+1.0s");
  });

  it("carries a title on the step label so a truncated one still has a tooltip (#436)", () => {
    const events: TraceEvent[] = [
      { seq: 1, ts: "2026-01-01T00:00:00.000Z", kind: "step_started", step_index: 0, uses: "ui/navigate" },
      { seq: 2, ts: "2026-01-01T00:00:00.010Z", kind: "step_finished", step_index: 0, outcome: "ok" },
    ];
    const { getByTestId } = render(<Timeline events={events} />);
    const group = getByTestId("step-group");
    const label = group.querySelector(".ev-label");
    expect(label?.getAttribute("title")).toBe(label?.textContent);
  });

  it("propagates a failed implicit judgment onto its step — red, reason inline, auto-expanded (#280)", () => {
    const events: TraceEvent[] = [
      {
        seq: 1,
        ts: "2026-01-01T00:00:00.000Z",
        kind: "step_started",
        step_index: 0,
        uses: "ui/assert-element",
        layer: "ui",
        with: { locator: { text: "Manager" }, expected: "not_exists", timeout: "5s" },
      },
      { seq: 2, ts: "2026-01-01T00:00:00.100Z", kind: "step_observation", step_index: 0, output_name: "satisfied", value: false },
      { seq: 3, ts: "2026-01-01T00:00:00.150Z", kind: "step_observation", step_index: 0, output_name: "count", value: 1 },
      { seq: 4, ts: "2026-01-01T00:00:00.200Z", kind: "step_finished", step_index: 0, outcome: "ok" },
      {
        seq: 5,
        ts: "2026-01-01T00:00:00.300Z",
        kind: "assertion_evaluated",
        check_id: "AC-5.1",
        assertion_index: 0,
        state: "fail",
        detail: 'expected text "Manager" to be absent within 5s, but 1 still matched',
        step_index: 0,
      },
      { seq: 6, ts: "2026-01-01T00:00:00.400Z", kind: "check_finished", verdict: "fail" },
    ];
    const { container, getByTestId } = render(<Timeline events={events} />);
    const group = getByTestId("step-group");
    // The judging step reads *failed*, not a green "step ok".
    expect(group.className).toContain("tone-fail");
    expect(getByTestId("step-outcome").textContent).toBe("failed");
    expect(getByTestId("step-outcome").textContent).not.toContain("step ok");
    // The semantic reason is surfaced inline on the step.
    expect(getByTestId("step-reason").textContent).toContain(
      'text "Manager" to be absent',
    );
    expect(group.querySelector(".ev-icon .ev-glyph-fail")).not.toBeNull();
    // Failed steps auto-expand (Allure-style).
    expect(group.querySelector("details")?.hasAttribute("open")).toBe(true);
    // The assertion is no longer a standalone orphan row — only the step
    // and the verdict remain at the top level.
    const topLabels = [...container.querySelectorAll(".ev-label")]
      .filter((e) => !e.closest(".step-inner"))
      .map((e) => e.textContent);
    expect(topLabels).toEqual(["ui/assert-element #0", "verdict: fail"]);
  });

  it("nests a request/response inspector under an api step, response open on 5xx (#280 follow-up)", () => {
    const events: TraceEvent[] = [
      {
        seq: 1,
        ts: "2026-01-01T00:00:00.000Z",
        kind: "step_started",
        step_index: 0,
        uses: "api/call",
        layer: "api",
        with: { method: "PUT", url: "http://x/api/roles/1", body: { name: "r" } },
      },
      { seq: 2, ts: "2026-01-01T00:00:00.100Z", kind: "step_observation", step_index: 0, output_name: "status", value: 500 },
      {
        seq: 3,
        ts: "2026-01-01T00:00:00.150Z",
        kind: "step_observation",
        step_index: 0,
        output_name: "body",
        value: { error: "write exception: immutable field" },
      },
      { seq: 4, ts: "2026-01-01T00:00:00.200Z", kind: "step_finished", step_index: 0, outcome: "ok" },
    ];
    const { getByTestId } = render(<Timeline events={events} />);
    const ax = getByTestId("api-exchange");
    expect(ax.textContent).toContain("PUT");
    expect(ax.textContent).toContain("http://x/api/roles/1");
    expect(ax.querySelector(".ax-status")?.textContent).toBe("500");
    expect(ax.querySelector(".ax-status")?.className).toContain("bad");
    // The response body opens automatically on a 5xx — the error is right there.
    expect(ax.textContent).toContain("write exception: immutable field");
  });

  it("nests a screenshot capture under its step, not a side panel (#280 polish)", () => {
    const sha = "a".repeat(64);
    const events: TraceEvent[] = [
      {
        seq: 1,
        ts: "2026-01-01T00:00:00.000Z",
        kind: "step_started",
        step_index: 0,
        uses: "ui/assert-element",
        with: { locator: { text: "x" }, expected: "visible" },
      },
      { seq: 2, ts: "2026-01-01T00:00:00.100Z", kind: "step_finished", step_index: 0, outcome: "ok" },
      // Emitted after the step closed, but carries step_index → nests back.
      {
        seq: 3,
        ts: "2026-01-01T00:00:00.200Z",
        kind: "step_observation",
        step_index: 0,
        output_name: "capture/screenshot",
        blob_sha256: sha,
      },
    ];
    const artifacts = [{ id: sha, kind: "capture/screenshot", url: `run/r/artifact/${sha}` }];
    const { getByTestId } = render(<Timeline events={events} artifacts={artifacts} />);
    const caps = getByTestId("step-captures");
    // The screenshot renders as an image, inside the step group.
    expect(caps.closest('[data-testid="step-group"]')).not.toBeNull();
    expect(caps.querySelector("img")?.getAttribute("src")).toBe(`run/r/artifact/${sha}`);
  });

  it("keeps artifact-backed outputs reachable inside the step diagnostics", () => {
    const sha = "b".repeat(64);
    const events: TraceEvent[] = [
      {
        seq: 1,
        ts: "2026-01-01T00:00:00.000Z",
        kind: "step_started",
        step_index: 0,
        uses: "api/call",
        with: { method: "GET", url: "http://x/api/large" },
      },
      {
        seq: 2,
        ts: "2026-01-01T00:00:00.100Z",
        kind: "step_observation",
        step_index: 0,
        output_name: "body",
        blob_sha256: sha,
      },
      {
        seq: 3,
        ts: "2026-01-01T00:00:00.200Z",
        kind: "step_finished",
        step_index: 0,
        outcome: "ok",
      },
    ];
    const artifacts = [{ id: sha, kind: "body", url: `run/r/artifact/${sha}` }];
    const { getByTestId } = render(<Timeline events={events} artifacts={artifacts} />);
    const blobs = getByTestId("step-blob-events");
    const link = blobs.querySelector<HTMLAnchorElement>(".ev-artifact");

    expect(blobs.closest('[data-testid="step-group"]')).not.toBeNull();
    expect(link?.textContent).toBe("open");
    expect(link?.getAttribute("href")).toBe(`run/r/artifact/${sha}`);
  });
});

describe("Artifacts", () => {
  it("explains per-secret masking counts beside an artifact", () => {
    const sha = "9".repeat(64);
    const { container } = render(
      <Artifacts
        artifacts={[
          {
            id: sha,
            kind: "capture/dom",
            url: `run/r/artifact/${sha}`,
            mask_counts: { admin_password: 37 },
          },
        ]}
      />,
    );
    expect(container.textContent).toContain("[redacted:admin_password] ×37");
  });

  it("renders screenshots as images and other blobs as links", () => {
    const sha = "a".repeat(64);
    const { container } = render(
      <Artifacts
        artifacts={[
          { id: sha, kind: "screenshot", url: `run/r/artifact/${sha}.png` },
          { id: "b".repeat(64), kind: "body", url: `run/r/artifact/${"b".repeat(64)}.json` },
        ]}
      />,
    );
    const imgs = container.querySelectorAll("img");
    expect(imgs).toHaveLength(1);
    expect(imgs[0].getAttribute("src")).toBe(`run/r/artifact/${sha}.png`);
    const links = container.querySelectorAll("a");
    expect(links).toHaveLength(2);
  });

  it("renders the runner's capture/* kinds inline (spec #202)", () => {
    // The runtime's failure-evidence capture emits exactly these
    // output names; the extensionless store URL is what the reader
    // builds. The screenshot must render as an image on kind alone.
    const shot = "c".repeat(64);
    const dom = "d".repeat(64);
    const { container } = render(
      <Artifacts
        artifacts={[
          { id: shot, kind: "capture/screenshot", url: `run/r/artifact/${shot}` },
          { id: dom, kind: "capture/dom", url: `run/r/artifact/${dom}` },
        ]}
      />,
    );
    const imgs = container.querySelectorAll("img");
    expect(imgs).toHaveLength(1);
    expect(imgs[0].getAttribute("src")).toBe(`run/r/artifact/${shot}`);
  });

  it("renders capture/video inline as a <video> with native controls (#215)", () => {
    const vid = "f".repeat(64);
    const { container, getByTestId } = render(
      <Artifacts
        artifacts={[{ id: vid, kind: "capture/video", url: `run/r/artifact/${vid}` }]}
      />,
    );
    const video = getByTestId("capture-video") as HTMLVideoElement;
    expect(video.tagName).toBe("VIDEO");
    expect(video.getAttribute("src")).toBe(`run/r/artifact/${vid}`);
    expect(video.hasAttribute("controls")).toBe(true);
    // Kept out of the image path — it isn't a screenshot.
    expect(container.querySelectorAll("img")).toHaveLength(0);
    // Labelled "Video", not the raw kind.
    expect(container.textContent).toContain("Video");
  });

  it("renders capture/network as a HAR request table with failing status flagged (#206)", async () => {
    const har = {
      log: {
        entries: [
          { request: { method: "GET", url: "http://x/" }, response: { status: 200 } },
          { request: { method: "POST", url: "http://x/api/charge" }, response: { status: 500 } },
        ],
      },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(har), { status: 200 })),
    );
    render(<HarTable url="run/r/artifact/net" />);
    const table = await screen.findByTestId("har-table");
    const rows = table.querySelectorAll("tbody tr.har-row");
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain("GET");
    expect(rows[1].className).toContain("har-bad");
    expect(rows[1].textContent).toContain("500");
  });

  it("survives a HAR blob with a non-array entries shape", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ log: {} }), { status: 200 })),
    );
    render(<HarTable url="run/r/artifact/empty" />);
    expect(await screen.findByText(/no requests recorded/i)).toBeTruthy();
  });
});

// ---- #210: in-page artifact inspection -----------------------------

describe("in-page inspection (#210)", () => {
  it("opens a failing HAR row to its redacted headers and bodies", async () => {
    const har = {
      log: {
        entries: [
          {
            request: {
              method: "POST",
              url: "http://x/api/charge",
              headers: [{ name: "authorization", value: "<redacted>" }],
              postData: { text: "<redacted>" },
            },
            response: {
              status: 500,
              headers: [{ name: "content-type", value: "application/json" }],
              content: { text: '{"error":"declined"}' },
            },
          },
        ],
      },
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(har), { status: 200 })));
    render(<HarTable url="run/r/artifact/net" />);
    const row = await screen.findByTestId("har-row");
    // Failure-relevant response evidence is visible immediately.
    expect(row.getAttribute("role")).toBe("button");
    expect(row.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("authorization")).toBeTruthy();
    expect(screen.getByText('{"error":"declined"}')).toBeTruthy();
    expect(screen.getAllByText("<redacted>").length).toBeGreaterThanOrEqual(1);
  });

  it("renders a captured DOM snapshot with source search; the render is collapsed by default", async () => {
    const html = "<html><body><button>Pay now</button><div>Payment complete</div></body></html>";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(html, { status: 200 })));
    render(<DomViewer url="run/r/artifact/dom" />);
    const viewer = await screen.findByTestId("dom-viewer");
    // The heavy iframe is collapsed by default; search is always available.
    expect(viewer.querySelector("iframe")).toBeNull();
    fireEvent.change(viewer.querySelector("input")!, { target: { value: "Payment complete" } });
    expect(screen.getByTestId("dom-matches").textContent).toContain("1 match");
    // Reveal the rendered snapshot — fully sandboxed (untrusted content).
    fireEvent.click(screen.getByTestId("dom-render-toggle"));
    const frame = viewer.querySelector("iframe");
    expect(frame?.getAttribute("sandbox")).toBe("");
    expect(frame?.getAttribute("srcdoc")).toContain("Payment complete");
  });

  it("renders an image artifact as a thumbnail that expands to full size on click", () => {
    const art = { id: "e".repeat(64), kind: "capture/screenshot", url: "run/r/artifact/shot" };
    render(<ScreenshotArtifact artifact={art} />);
    const btn = screen.getByTestId("shot-toggle");
    // Collapsed (thumbnail) by default.
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    expect(btn.className).toContain("shot-collapsed");
    fireEvent.click(btn);
    // Expanded (full size) after click.
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(btn.className).toContain("shot-expanded");
    expect(btn.querySelector("img")?.getAttribute("src")).toBe("run/r/artifact/shot");
  });

  it("expands only the failing step and its screenshot", () => {
    const failShot = "f".repeat(64);
    const passShot = "p".repeat(64);
    const events: TraceEvent[] = [
      { seq: 1, ts: "t1", kind: "step_started", step_index: 0, uses: "ui/click" },
      { seq: 2, ts: "t2", kind: "step_observation", step_index: 0, output_name: "capture/screenshot", blob_sha256: failShot },
      { seq: 3, ts: "t3", kind: "step_finished", step_index: 0, outcome: "error", detail: "locator `#missing` never resolved" },
      { seq: 4, ts: "t4", kind: "step_started", step_index: 1, uses: "ui/wait", with: { timeout: "8s" } },
      { seq: 5, ts: "t5", kind: "step_finished", step_index: 1, outcome: "timeout", detail: "action `ui/wait` timed out after 8s" },
      { seq: 6, ts: "t6", kind: "step_started", step_index: 2, uses: "ui/navigate" },
      { seq: 7, ts: "t7", kind: "step_observation", step_index: 2, output_name: "capture/screenshot", blob_sha256: passShot },
      { seq: 8, ts: "t8", kind: "step_finished", step_index: 2, outcome: "ok" },
    ];
    const artifacts = [
      { id: failShot, kind: "capture/screenshot", url: "fail.png" },
      { id: passShot, kind: "capture/screenshot", url: "pass.png" },
    ];
    const { container } = render(<Timeline events={events} artifacts={artifacts} />);
    const groups = container.querySelectorAll<HTMLElement>('[data-testid="step-group"]');

    expect(groups[0].querySelector<HTMLDetailsElement>(":scope > details")?.open).toBe(true);
    const failedShot = groups[0].querySelector('[data-testid="shot-toggle"]');
    expect(failedShot?.getAttribute("aria-expanded")).toBe("true");
    expect(groups[0].querySelector('[data-testid="step-reason"]')?.textContent).toContain(
      "locator `#missing` never resolved",
    );
    expect(groups[0].querySelector(".step-body")?.firstElementChild).toBe(
      groups[0].querySelector('[data-testid="step-captures"]'),
    );
    const inconclusiveLead = groups[1].querySelector('[data-testid="step-inconclusive-lead"]');
    expect(inconclusiveLead?.textContent).toContain("action `ui/wait` timed out after 8s");
    expect(inconclusiveLead?.textContent).toContain("Deadline: 8s");
    expect(groups[1].querySelector('[data-testid="step-captures"]')).toBeNull();
    expect(groups[2].querySelector('[data-testid="shot-toggle"]')?.getAttribute("aria-expanded"))
      .toBe("false");
  });

  it("keeps a reader-opened step open across rerenders", async () => {
    const events: TraceEvent[] = [
      { seq: 1, ts: "t1", kind: "step_started", step_index: 0, uses: "ui/navigate" },
      { seq: 2, ts: "t2", kind: "step_finished", step_index: 0, outcome: "ok" },
    ];
    const { container, rerender } = render(<Timeline events={events} />);
    const disclosure = container.querySelector<HTMLDetailsElement>(
      '[data-testid="step-group"] > details',
    )!;

    expect(disclosure.open).toBe(false);
    // #503/#435: a CLOSED step keeps its `md:sticky` pin (there's no body
    // scrolled beneath it yet to occlude) — the DOM/class contract the R2
    // fix relies on. jsdom does not compute layout/occlusion, so this
    // cannot prove the sticky header stops covering the body; it only
    // proves the class swap this mechanism depends on actually fires. The
    // occlusion fix itself was verified against the real served SPA (see
    // the spec/PR), not by this test.
    expect(disclosure.querySelector("summary")?.className).toContain("md:sticky");
    fireEvent.click(disclosure.querySelector("summary")!);
    await waitFor(() => expect(disclosure.open).toBe(true));
    // Once OPEN, the summary's own `md:sticky` pin is dropped so it can
    // never permanently cover the tail of its own body.
    expect(disclosure.querySelector("summary")?.className).not.toContain("md:sticky");
    rerender(<Timeline events={[...events]} selectedStep={undefined} />);
    expect(disclosure.open).toBe(true);
    expect(disclosure.querySelector("summary")?.className).not.toContain("md:sticky");
  });

  it("groups a step's events into a node and keeps the verdict standalone", () => {
    const events: TraceEvent[] = [
      { seq: 1, ts: "t1", kind: "step_started", step_index: 0, uses: "ui/navigate", with: { url: "http://x/" } },
      { seq: 2, ts: "t2", kind: "step_observation", step_index: 0, output_name: "count", value: 1 },
      { seq: 3, ts: "t3", kind: "step_finished", step_index: 0, outcome: "ok" },
      { seq: 4, ts: "t4", kind: "check_finished", verdict: "pass" },
    ];
    const { container } = render(<Timeline events={events} />);
    const groups = container.querySelectorAll('[data-testid="step-group"]');
    expect(groups).toHaveLength(1);
    expect(groups[0].textContent).toContain("navigate");
    expect(groups[0].textContent).not.toContain("step ok");
    // A green status icon communicates success without redundant prose.
    expect(groups[0].querySelector(".ev-icon .ev-glyph-pass")).not.toBeNull();
    expect(groups[0].querySelector('[data-testid="step-outcome"]')).toBeNull();
    // The lifecycle stays reachable as one diagnostic subtree instead
    // of repeating started / observed / finished rows.
    const raw = groups[0].querySelector(".step-raw pre");
    expect(raw?.textContent).toContain("ui/navigate");
    // Raw execution payload is a second, collapsed disclosure beneath the
    // product evidence.
    expect(groups[0].querySelectorAll("details")).toHaveLength(2);
    expect(groups[0].querySelector<HTMLDetailsElement>('[data-testid="step-raw"]')?.open)
      .toBe(false);
    expect(groups[0].querySelector("summary")?.className).toContain("md:sticky");
    // The verdict is a standalone row, never folded into a step group.
    const labels = [...container.querySelectorAll(".ev-label")]
      .filter((e) => !e.closest(".step-inner"))
      .map((e) => e.textContent);
    expect(labels).toContain("verdict: pass");
  });

  it("renders structured query results as a table inside their step", () => {
    const events: TraceEvent[] = [
      {
        seq: 1,
        ts: "t1",
        kind: "step_started",
        step_index: 0,
        uses: "db/query",
        with: { sql: "select id, state from jobs" },
      },
      {
        seq: 2,
        ts: "t2",
        kind: "step_observation",
        step_index: 0,
        output_name: "rows",
        value: [
          { id: 7, state: "failed" },
          { id: 8, state: "ready" },
        ],
      },
      {
        seq: 3,
        ts: "t3",
        kind: "step_finished",
        step_index: 0,
        outcome: "ok",
      },
    ];
    const { getByTestId } = render(<Timeline events={events} />);
    const output = getByTestId("structured-outputs");
    expect(output.closest('[data-testid="step-group"]')).not.toBeNull();
    expect(output.querySelectorAll("tbody tr")).toHaveLength(2);
    expect(output.textContent).toContain("failed");
  });
});

// ---- #214: element-highlight overlay --------------------------------

describe("element-highlight (#214)", () => {
  it("notes an absent target from capture/target-rect", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify([
            { selector: 'role=button[name="Sign in with SSO"]', expected: "visible", found: false },
          ]),
          { status: 200 },
        ),
      ),
    );
    render(
      <ScreenshotArtifact
        artifact={{ id: "a".repeat(64), kind: "capture/screenshot", url: "run/r/artifact/shot" }}
        rectsUrl="run/r/artifact/rect"
      />,
    );
    const note = await screen.findByTestId("target-note");
    expect(note.textContent).toContain("Sign in with SSO");
  });

  it("consumes capture/target-rect as an overlay, not a listed artifact row", () => {
    const { container } = render(
      <Artifacts
        artifacts={[
          { id: "s".repeat(64), kind: "capture/screenshot", url: "u/shot" },
          { id: "t".repeat(64), kind: "capture/target-rect", url: "u/rect" },
        ]}
      />,
    );
    expect(container.textContent).not.toContain("capture/target-rect");
    expect(container.querySelectorAll(".artifact")).toHaveLength(1);
  });

  it("lists capture/target-rect as its own row when there's no screenshot to overlay", () => {
    const { container } = render(
      <Artifacts artifacts={[{ id: "t".repeat(64), kind: "capture/target-rect", url: "u/rect" }]} />,
    );
    // Not lost: rendered as its own artifact row (friendly label).
    expect(container.querySelectorAll(".artifact")).toHaveLength(1);
    expect(container.textContent).toContain("Target highlight");
  });
});

// ---- #193: ④ delivery-web span chain --------------------------------

import { Sparkline } from "../views/VerificationPage";
import type { SpanModel } from "../api";

describe("SpanChain (④)", () => {
  it("renders the ordered layer chain with per-layer outcome", () => {
    const spans: SpanModel[] = [
      { seq: 1, layer: "ui", ok: true },
      { seq: 3, layer: "api", ok: true },
      { seq: 5, layer: "data", ok: false, detail: "timeout" },
    ];
    render(<SpanChain spans={spans} />);
    const chain = screen.getByTestId("spanchain");
    expect(chain.textContent).toContain("ui");
    expect(chain.textContent).toContain("api");
    // Failure detail stays in the tooltip; the horizontal path remains compact.
    const failNode = chain.querySelector(".span-fail");
    expect(failNode?.textContent).toContain("db");
    expect(failNode?.getAttribute("title")).toContain("timeout");
  });

  it("collapses adjacent steps in the same delivery layer", () => {
    render(
      <SpanChain
        spans={Array.from({ length: 12 }, (_, i) => ({
          seq: i + 1,
          layer: "ui",
          ok: i !== 6,
          detail: i === 6 ? "target absent" : undefined,
        }))}
      />,
    );
    const chain = screen.getByTestId("spanchain");
    expect(chain.querySelectorAll(".span-node")).toHaveLength(1);
    expect(chain.textContent).toContain("12 steps");
    expect(chain.querySelector(".span-node")?.className).toContain("span-fail");
  });

  it("keeps non-adjacent visits to the same layer as separate nodes", () => {
    render(
      <SpanChain
        spans={[
          { seq: 1, layer: "ui", ok: true },
          { seq: 2, layer: "api", ok: true },
          { seq: 3, layer: "ui", ok: true },
        ]}
      />,
    );
    expect(screen.getByTestId("spanchain").querySelectorAll(".span-node")).toHaveLength(3);
  });

  it("says layer unknown for a pre-tag run instead of guessing", () => {
    render(<SpanChain spans={[]} />);
    expect(screen.getByTestId("spanchain-unknown").textContent).toContain(
      "layer unknown",
    );
  });
});

// ---- #193: ② criterion sparkline ------------------------------------

describe("Sparkline (②)", () => {
  it("renders one dot per run, absent runs dashed", () => {
    const { container } = render(
      <Sparkline verdicts={["pass", "fail", null, "inconclusive:timeout"]} />,
    );
    const dots = container.querySelectorAll(".dot");
    expect(dots).toHaveLength(4);
    expect(dots[0].className).toContain("verdict-pass");
    expect(dots[1].className).toContain("verdict-fail");
    expect(dots[2].className).toContain("dot-absent");
    expect(dots[3].className).toContain("verdict-inconclusive");
  });
});

// ---- #280: run status roll-up (donut + counts) ----------------------

import { StatusDonut, tallyChecks, tallyCriteria } from "../views/RunPage";

describe("run status roll-up (#280)", () => {
  const crit = (id: string, checks: { id: string; verdict: string | null }[]) => ({
    id,
    verdict: null,
    checks,
  });

  it("tallies check verdicts across criteria, bucketing pending and inconclusive", () => {
    const t = tallyChecks([
      crit("AC-1", [
        { id: "a", verdict: "pass" },
        { id: "b", verdict: "fail" },
      ]),
      crit("AC-2", [
        { id: "c", verdict: "inconclusive:timeout" },
        { id: "d", verdict: null },
      ]),
    ]);
    expect(t).toEqual({ pass: 1, fail: 1, inconclusive: 1, pending: 1, total: 4 });
  });

  it("tallies criteria independently from their executable checks", () => {
    const t = tallyCriteria([
      { id: "AC-1", verdict: "pass", checks: [{ id: "a", verdict: "pass" }] },
      {
        id: "AC-2",
        verdict: "inconclusive:empty_aggregation",
        checks: [],
      },
    ]);
    expect(t).toEqual({
      pass: 1,
      fail: 0,
      inconclusive: 1,
      pending: 0,
      total: 2,
    });
  });

  it("renders a donut with the total in the middle, one arc per non-zero status", () => {
    const { getByTestId } = render(
      <StatusDonut tally={{ pass: 3, fail: 1, inconclusive: 0, pending: 0, total: 4 }} />,
    );
    const summary = getByTestId("status-summary");
    expect(getByTestId("count-pass").textContent).toContain("3");
    expect(getByTestId("count-fail").textContent).toContain("1");
    expect(summary.querySelector(".donut-center")?.textContent).toBe("4");
    // Only pass + fail are non-zero → two arcs drawn.
    expect(summary.querySelectorAll(".donut-seg")).toHaveLength(2);
  });
});
