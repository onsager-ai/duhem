// The run header's verdict band (#563, compact-only since #694): the
// verdict word in the heading, the run number, a summary on the same line,
// and the first failure on fail — a failed check, or else a failed setup
// or required cleanup. Every case here was checked by breaking the
// component first.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CheckDetail, LifecycleBlock, RunDetail } from "../api";
import { lifecycleKey } from "../lifecycle";
import { VerdictBand } from "../views/RunScaffold";
import { runRoutes } from "../views/run-routes";
import {
  criteriaTally,
  finishedAt,
  firstFailedAssertion,
  firstFailedCheck,
  firstFailedLifecycle,
  verdictWord,
} from "../verdict-band";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function run(overrides: Partial<RunDetail> = {}): RunDetail {
  return {
    run_id: "R1",
    verification: "pegasus-register",
    run_number: 1,
    started_at: "2026-07-22T14:03:00.000Z",
    duration_ms: 1200,
    children: [],
    inputs: {},
    verdict: "pass",
    status: "finished",
    setup_aborted: false,
    has_definition: false,
    criteria: [
      { id: "AC-1", verdict: "pass", checks: [{ id: "AC-1.1", verdict: "pass" }] },
      { id: "AC-2", verdict: "pass", checks: [{ id: "AC-2.1", verdict: "pass" }] },
    ],
    ...overrides,
  };
}

// AC-7 is inconclusive and listed first, so a derivation that picks the
// first non-pass check (rather than the first *fail*) lands on it.
const FAILING = run({
  verdict: "fail",
  criteria: [
    { id: "AC-7", verdict: "inconclusive:environment_error", checks: [{ id: "AC-7.1", verdict: "inconclusive:environment_error" }] },
    {
      id: "AC-5",
      verdict: "fail",
      checks: [
        { id: "AC-5.1", verdict: "pass" },
        { id: "AC-5.2", verdict: "fail" },
      ],
    },
    { id: "AC-6", verdict: "fail", checks: [{ id: "AC-6.1", verdict: "fail" }] },
    { id: "AC-8", verdict: "pass", checks: [{ id: "AC-8.1", verdict: "pass" }] },
  ],
});

function check(timeline: CheckDetail["timeline"]): CheckDetail {
  return {
    criterion_id: "AC-5",
    check_id: "AC-5.2",
    verdict: "fail",
    spans: [],
    timeline,
    artifacts: [],
  };
}

const assertion = (state: string, detail: string, expr?: string) => ({
  seq: 1,
  ts: "2026-07-22T14:03:00.020Z",
  kind: "assertion_evaluated",
  state,
  detail,
  ...(expr ? { expr } : {}),
});

const FAILED_CHECK = check([
  assertion("pass", "actual 200, expected 200", "$steps.a.outputs.status == 200"),
  assertion("fail", "actual 500, expected 201", "$steps.b.outputs.status == 201"),
  assertion("fail", "actual 404, expected 200"),
]);

function stubFetch(checkDetail: CheckDetail = FAILED_CHECK) {
  const fetchMock = vi.fn(async (url: string) => {
    const path = String(url);
    if (path.includes("/failure.json")) return new Response(JSON.stringify({ failing: [] }));
    if (path.includes("/checks/")) return new Response(JSON.stringify(checkDetail));
    return new Response(JSON.stringify(FAILING));
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderBand(detail: RunDetail) {
  return render(
    <MemoryRouter>
      <VerdictBand run={detail} connection="connected" />
    </MemoryRouter>,
  );
}

function block(
  phase: LifecycleBlock["phase"],
  status: LifecycleBlock["status"],
  overrides: Partial<LifecycleBlock> = {},
): LifecycleBlock {
  const seq = phase === "setup" ? 10 : 90;
  return {
    phase,
    status,
    scope: [],
    started_at: "2026-07-22T14:03:00.000Z",
    duration_ms: 5,
    steps: [{ index: 0, uses: "cli/exec", outcome: status === "passed" ? "ok" : "error", detail: status === "passed" ? undefined : "exit 1", duration_ms: 5 }],
    failing_step: status === "passed" ? undefined : 0,
    timeline: [{ seq, ts: "2026-07-22T14:03:00.000Z", kind: "step_started" }],
    ...overrides,
  };
}

// The #694 report: the body passed, a required cleanup failed, so the
// gate failed while every criterion and check passes.
const CLEANUP_FAILED = run({
  verdict: "fail",
  body_verdict: "pass",
  criteria: [{ id: "AC-1", verdict: "pass", checks: [{ id: "AC-1.1", verdict: "pass" }] }],
  lifecycle: [
    block("setup", "passed"),
    block("teardown", "failed", { cleanup_policy: "required" }),
  ],
});

// Mirrors the self-verification VD's `{role: heading, text: pass}`:
// Playwright's `role=heading >> internal:has-text="pass"i` — a heading
// whose text contains the needle, case-insensitively.
function headingWithText(needle: RegExp): HTMLElement | undefined {
  return screen
    .queryAllByRole("heading")
    .find((heading) => needle.test(heading.textContent ?? ""));
}

describe("verdict band derivations", () => {
  it("names the verdict as a word with its tone", () => {
    expect(verdictWord("pass", "finished")).toEqual({ word: "Passed", tone: "pass" });
    expect(verdictWord("fail", "finished")).toEqual({ word: "Failed", tone: "fail" });
    expect(verdictWord("inconclusive:timeout", "finished")).toEqual({ word: "Inconclusive", tone: "inconclusive" });
    expect(verdictWord(null, "running")).toEqual({ word: "Running", tone: "live" });
    // A running run never shows a stale or partial verdict as final.
    expect(verdictWord("fail", "running")).toEqual({ word: "Running", tone: "live" });
    expect(verdictWord(null, "aborted")).toEqual({ word: "Aborted", tone: "none" });
    expect(verdictWord(null, "finished")).toEqual({ word: "No verdict", tone: "none" });
  });

  it("tallies passing criteria", () => {
    expect(criteriaTally(FAILING).count).toBe("1/4 criteria");
    expect(criteriaTally(run()).count).toBe("2/2 criteria");
    expect(criteriaTally(run({ criteria: [{ id: "AC-1", verdict: "fail", checks: [] }] })).count).toBe(
      "0/1 criterion",
    );
    expect(criteriaTally(run({ criteria: [] })).count).toBe("No criteria recorded");
    expect(criteriaTally(run({
      criteria: [],
      children: [{
        run_id: "C",
        verification: "child",
        verdict: "fail",
        status: "finished",
        duration_ms: 50,
        check_totals: { pass: 0, fail: 1, inconclusive: 0, pending: 0, total: 1 },
      }],
    })).count).toBe("0/1 run");
  });

  it("names a failed required cleanup and a failed setup after the body tally", () => {
    expect(criteriaTally(CLEANUP_FAILED)).toEqual({ count: "1/1 criterion", total: 1, lifecycleFailures: "required cleanup failed" });
    expect(criteriaTally(run({
      lifecycle: [
        block("teardown", "failed", { cleanup_policy: "required" }),
        block("teardown", "aborted", { cleanup_policy: "required" }),
      ],
    })).lifecycleFailures).toBe("2 required cleanups failed");
    expect(criteriaTally(run({ criteria: [], lifecycle: [block("setup", "failed")] }))).toEqual({
      count: "No criteria recorded", total: 0, lifecycleFailures: "setup failed",
    });
    // Diagnostic cleanup is evidence only; it does not gate the run.
    expect(criteriaTally(run({
      lifecycle: [block("teardown", "failed", { cleanup_policy: "diagnostic_only" })],
    })).lifecycleFailures).toBe("");
  });

  it("finds the first failed setup or required cleanup in recorded order", () => {
    expect(firstFailedLifecycle(CLEANUP_FAILED)).toBe(CLEANUP_FAILED.lifecycle![1]);
    expect(firstFailedLifecycle(run())).toBeNull();
    expect(firstFailedLifecycle(run({
      lifecycle: [block("teardown", "failed", { cleanup_policy: "diagnostic_only" })],
    }))).toBeNull();
  });

  it("finds the first failed check in criteria order, skipping non-fail verdicts", () => {
    expect(firstFailedCheck(FAILING)).toEqual({ criterionId: "AC-5", checkId: "AC-5.2" });
  });

  it("finds no failed check on a run without one", () => {
    expect(firstFailedCheck(run())).toBeNull();
    expect(
      firstFailedCheck(run({ verdict: "inconclusive:timeout", criteria: FAILING.criteria.slice(0, 1) })),
    ).toBeNull();
  });

  it("splits the first failed assertion into expected and observed", () => {
    expect(firstFailedAssertion(FAILED_CHECK)).toEqual({
      expr: "$steps.b.outputs.status == 201",
      expected: "201",
      observed: "500",
      full: "actual 500, expected 201",
    });
    // The semantic shape the check page also splits.
    expect(
      firstFailedAssertion(check([assertion("fail", 'expected text "Manager" to be absent within 5s, but 1 still matched')])),
    ).toMatchObject({ expected: 'text "Manager" to be absent within 5s', observed: "1 still matched" });
  });

  it("truncates each side at about 80 characters and keeps the full detail", () => {
    const long = `"${"x".repeat(200)}"`;
    const failure = firstFailedAssertion(check([assertion("fail", `actual ${long}, expected "short"`)]));
    expect(failure?.expected).toBe('"short"');
    expect(failure?.observed).toBe(`${long.slice(0, 80)}…`);
    expect(failure?.full).toBe(`actual ${long}, expected "short"`);
    const reason = firstFailedAssertion(check([assertion("fail", "y".repeat(120))]));
    expect(reason?.expected).toBeUndefined();
    expect(reason?.reason).toBe(`${"y".repeat(80)}…`);
  });

  it("returns null for a check detail without a timeline", () => {
    expect(firstFailedAssertion({ ...check([]), timeline: undefined } as unknown as CheckDetail)).toBeNull();
  });

  it("returns null when no assertion failed", () => {
    expect(firstFailedAssertion(check([assertion("pass", "actual 1, expected 1")]))).toBeNull();
  });

  it("uses RunDetail duration and calculates the finished timestamp", () => {
    expect(finishedAt("2026-07-22T14:03:00.000Z", 1500)?.toISOString()).toBe("2026-07-22T14:03:01.500Z");
    expect(finishedAt("2026-07-22T14:03:00.000Z", null)).toBeNull();
  });
});

describe("verdict band timestamps", () => {
  it("shows the compact finish time and exposes the full timestamp on activation", () => {
    stubFetch();
    renderBand(run());
    const time = screen.getByTestId("verdict-time");
    const stamp = time.querySelector("time");
    // Finish = started_at + RunDetail.duration_ms (1200 ms in this fixture).
    const finish = "2026-07-22T14:03:01.200Z";
    expect(stamp?.getAttribute("datetime")).toBe(finish);
    expect(stamp?.textContent).toBe(new Date(finish).toLocaleString(undefined, {
      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).replace(", ", " "));
    fireEvent.click(screen.getByRole("button", { name: /finished timestamp/i }));
    expect(screen.getByRole("dialog", { name: "Finished" }).textContent).toContain("01.200");
  });

  it("falls back to the recorded start when finish is unavailable", () => {
    stubFetch();
    renderBand(run({ verdict: null, status: "running" }));
    const time = screen.getByTestId("verdict-time");
    expect(time.querySelector("time")?.getAttribute("datetime")).toBe("2026-07-22T14:03:00.000Z");
    expect(screen.getByRole("button", { name: /started timestamp/i })).toBeTruthy();
  });

  it("omits the time for missing or invalid run header timestamps", () => {
    stubFetch();
    const { rerender } = renderBand(run({ started_at: null }));
    expect(screen.queryByTestId("verdict-time")).toBeNull();
    rerender(<MemoryRouter><VerdictBand run={run({ started_at: "not a date" })} connection="connected" /></MemoryRouter>);
    expect(screen.queryByTestId("verdict-time")).toBeNull();
  });
});

describe("VerdictBand", () => {
  it("renders a pass on one compact line inside the heading", () => {
    stubFetch();
    renderBand(run());
    const word = screen.getByTestId("verdict-word");
    expect(word.textContent).toBe("Passed");
    expect(word.className).toContain("text-pass");
    // Compact only (#694): no display-size word, no expanded state.
    expect(word.className).not.toContain("text-3xl");
    expect(screen.getByTestId("verdict-band").hasAttribute("data-collapsed")).toBe(false);
    // The VD's `{role: heading, text: pass}` still resolves.
    expect(headingWithText(/pass/i)).toBeTruthy();
    expect(headingWithText(/pass/i)?.contains(word)).toBe(true);
    const mark = screen.getByTestId("verdict-band").querySelector("svg");
    expect(mark?.getAttribute("data-verdict")).toBe("pass");
    expect(mark?.getAttribute("class")).toContain("size-5");
    const summary = screen.getByTestId("verdict-summary");
    expect(summary.textContent).toContain("2/2 criteria passed");
    expect(summary.textContent).toContain("Duration 1.2s");
    expect(summary.querySelector(".lucide-flag")).toBeNull();
    expect(screen.queryByTestId("first-failure")).toBeNull();
  });

  it("renders a fail with the first failure linked to its check", async () => {
    const fetchMock = stubFetch();
    renderBand(FAILING);
    const word = screen.getByTestId("verdict-word");
    expect(word.textContent).toBe("Failed");
    expect(word.className).toContain("text-fail");
    const line = screen.getByTestId("first-failure");
    expect(line.getAttribute("href")).toBe(`/run/R1/check/${encodeURIComponent("AC-5::AC-5.2")}`);
    expect(line.textContent).toContain("AC-5.2");
    await waitFor(() => expect(screen.getByTestId("first-failure-expected").textContent).toBe("201"));
    expect(screen.getByTestId("first-failure-observed").textContent).toBe("500");
    expect(line.getAttribute("title")).toBe("actual 500, expected 201");
    // The detail is fetched for the first failed check only.
    const checkCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes("/checks/"));
    expect(checkCalls.map(([url]) => String(url))).toEqual([
      `api/runs/R1/checks/${encodeURIComponent("AC-5::AC-5.2")}.json`,
    ]);
    // The first-failure line sits outside the heading, so the heading's
    // accessible name stays the verdict and the run.
    expect(within(screen.getByRole("heading")).queryByTestId("first-failure")).toBeNull();
  });

  it("still names the failed check when its detail cannot be read", async () => {
    // A payload without a timeline, as a stub that answers every URL
    // with the run detail returns: no pair, no unhandled error.
    stubFetch(FAILING as unknown as CheckDetail);
    renderBand(FAILING);
    const line = screen.getByTestId("first-failure");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(line.textContent).toBe("First failure AC-5.2");
    expect(screen.queryByTestId("first-failure-expected")).toBeNull();
  });

  it("renders an inconclusive run with its cause and no failure line", () => {
    stubFetch();
    renderBand(
      run({
        verdict: "inconclusive:environment_error",
        criteria: [{ id: "AC-7", verdict: "inconclusive:environment_error", checks: [{ id: "AC-7.1", verdict: "inconclusive:environment_error" }] }],
      }),
    );
    const word = screen.getByTestId("verdict-word");
    expect(word.textContent).toBe("Inconclusive");
    expect(word.className).toContain("text-inconclusive");
    expect(screen.getByRole("heading").textContent).toContain("environment_error");
    expect(screen.queryByTestId("first-failure")).toBeNull();
  });

  it("renders a running run in the live tone, without a duration", () => {
    stubFetch();
    renderBand(run({ verdict: null, status: "running" }));
    const word = screen.getByTestId("verdict-word");
    expect(word.textContent).toBe("Running");
    expect(word.className).toContain("text-live");
    expect(screen.getByTestId("verdict-band").textContent).toContain("connected");
    expect(screen.getByTestId("verdict-band").querySelector("svg")?.getAttribute("data-verdict")).toBe("running");
    const summary = screen.getByTestId("verdict-summary").textContent ?? "";
    expect(summary).not.toContain("Duration");
    expect(screen.getByRole("button", { name: /started timestamp/i })).toBeTruthy();
  });

  it("names the run by verification and number, the ULID in its tooltip", () => {
    stubFetch();
    renderBand(run({ run_id: "01M7M0E6RUNULID", run_number: 28, verdict: "fail" }));
    expect(screen.getByRole("heading", { name: /^Failed\s*pegasus-register\s*#28$/ })).toBeTruthy();
    const number = screen.getByTestId("run-number");
    expect(number.textContent).toBe("#28");
    expect(number.getAttribute("title")).toBe("01M7M0E6RUNULID");
    expect(screen.getByRole("button", { name: "Copy run ID" }).getAttribute("data-run-id")).toBe(
      "01M7M0E6RUNULID",
    );
  });

  it("says why a run with a passing body failed and links the failed cleanup", () => {
    const fetchMock = stubFetch();
    renderBand(CLEANUP_FAILED);
    expect(screen.getByTestId("verdict-word").textContent).toBe("Failed");
    expect(screen.getByTestId("verdict-summary").textContent).toContain("1/1 criterion passed");
    expect(screen.getByText("required cleanup failed", { exact: true })).toBeTruthy();
    const line = screen.getByTestId("first-failure");
    expect(line.getAttribute("href")).toBe(
      `/run/R1/lifecycle/${encodeURIComponent(lifecycleKey(CLEANUP_FAILED.lifecycle![1]))}`,
    );
    expect(line.textContent).toBe("First failure leaf required cleanup exit 1");
    // Derived from the recorded block: no check detail is fetched.
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("/checks/"))).toBe(false);
  });

  it("links a failed check-scoped cleanup through its check page", () => {
    stubFetch();
    renderBand(run({
      verdict: "fail",
      criteria: [{ id: "AC-1", verdict: "pass", checks: [{ id: "AC-1.1", verdict: "pass" }] }],
      lifecycle: [block("teardown", "failed", {
        cleanup_policy: "required",
        scope: [{ kind: "criterion", id: "AC-1" }, { kind: "check", id: "AC-1.1" }],
      })],
    }));
    expect(screen.getByTestId("first-failure").getAttribute("href")).toBe(
      `/run/R1/check/${encodeURIComponent("AC-1::AC-1.1")}?lifecycle=90`,
    );
  });
});

describe("RunScaffold verdict band", () => {
  function renderScaffold() {
    return render(
      <MemoryRouter initialEntries={["/run/R1/results"]}>
        <Routes>{runRoutes}</Routes>
      </MemoryRouter>,
    );
  }

  it("leaves the failed check's id naming only its Results-tree link", async () => {
    // Duhem compiles `{role: link, name: X}` to Playwright's public
    // `role=link[name="X"]`, a whole-name, case-insensitive match. This
    // asserts the stricter case-insensitive *substring* match (what
    // `getByRole({ name })` does by default), which covers both.
    stubFetch();
    renderScaffold();
    const band = await screen.findByTestId("first-failure");
    await waitFor(() => expect(screen.getByTestId("first-failure-expected")).toBeTruthy());
    const named = screen.getAllByRole("link", {
      name: (accessibleName) => accessibleName.toLowerCase().includes("ac-5.2"),
    });
    expect(named).toHaveLength(1);
    expect(screen.getByTestId("run-tree").contains(named[0])).toBe(true);
    // The band link keeps the id visible and the detail in its title.
    // Label in Name (WCAG 2.5.3): the name is where the visible text starts.
    expect(screen.getByRole("link", { name: "First failure" })).toBe(band);
    expect(band.textContent?.startsWith("First failure")).toBe(true);
    expect(band.textContent).toContain("AC-5.2");
    expect(band.getAttribute("title")).toBe("actual 500, expected 201");
  });

  it("shows the duration recorded on RunDetail", async () => {
    stubFetch();
    renderScaffold();
    await waitFor(() =>
      expect(screen.getByTestId("verdict-summary").textContent).toContain("Duration 1.2s"),
    );
  });
});
