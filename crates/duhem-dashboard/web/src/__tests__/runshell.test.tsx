// Run report shell (#284 tree redesign): the run header verdict, the
// criteria → check tree rail (each check a link named by its check id),
// the summary roll-up tiles, and the active-check highlight when a check
// is open. Replaces the former per-run tab-bar tests.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RunDetail } from "../api";
import { runRoutes } from "../views/run-routes";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// pegasus-register-shaped run: 4 checks — 2 pass, 1 fail, 1 inconclusive.
const RUN = {
  branch: undefined as string | undefined,
  pr: undefined as string | undefined,
  ci_url: undefined as string | undefined,
  run_id: "R1",
  verification: "pegasus-register",
  run_number: 1,
  started_at: "2026-07-22T14:03:00.000Z",
  duration_ms: 1200,
  children: [],
  inputs: {},
  verdict: "fail",
  status: "finished",
  setup_aborted: false,
  has_definition: true,
  criteria: [
    {
      id: "AC-5",
      verdict: "fail",
      checks: [
        { id: "AC-5.1", verdict: "fail" },
        { id: "AC-5.2", verdict: "pass" },
      ],
    },
    {
      id: "AC-7",
      verdict: "inconclusive:environment_error",
      checks: [{ id: "AC-7.1", verdict: "inconclusive:environment_error" }],
    },
    { id: "AC-6", verdict: "pass", checks: [{ id: "AC-6.1", verdict: "pass" }] },
  ],
};

const CHECK = {
  criterion_id: "AC-5",
  check_id: "AC-5.1",
  verdict: "fail",
  spans: [{ seq: 1, layer: "ui", ok: false, detail: "text present" }],
  timeline: [
    {
      seq: 1,
      ts: "2026-07-22T14:03:00.000Z",
      kind: "step_started",
      criterion_id: "AC-5",
      check_id: "AC-5.1",
      step_index: 0,
      uses: "ui/navigate",
      layer: "ui",
    },
    {
      seq: 2,
      ts: "2026-07-22T14:03:00.010Z",
      kind: "step_finished",
      step_index: 0,
      outcome: "ok",
    },
    {
      seq: 3,
      ts: "2026-07-22T14:03:00.020Z",
      kind: "assertion_evaluated",
      state: "fail",
      detail: 'expected text "Manager" to be absent within 5s, but 1 still matched',
      step_index: 0,
    },
  ],
  artifacts: [],
};

const TRIAGE_CHECK = {
  ...CHECK,
  timeline: [
    { seq: 1, ts: "t1", kind: "step_started", criterion_id: "AC-5", check_id: "AC-5.1", step_index: 0, uses: "ui/navigate" },
    { seq: 2, ts: "t2", kind: "step_finished", step_index: 0, outcome: "ok" },
    { seq: 3, ts: "t3", kind: "step_started", criterion_id: "AC-5", check_id: "AC-5.1", step_index: 1, uses: "ui/click" },
    { seq: 4, ts: "t4", kind: "step_finished", step_index: 1, outcome: "error" },
    { seq: 5, ts: "t5", kind: "step_started", criterion_id: "AC-5", check_id: "AC-5.1", step_index: 2, uses: "ui/wait", with: { timeout: "5s" } },
    { seq: 6, ts: "t6", kind: "step_finished", step_index: 2, outcome: "ok" },
  ],
};

const DEFINITION = `
criteria:
  - id: AC-5
    checks:
      - id: AC-5.1
        steps:
          - id: open-page
            uses: ui/navigate
          - id: submit-form
            uses: ui/click
`;

function stub(
  run = RUN,
  check: Record<string, unknown> = CHECK,
  definition = DEFINITION,
) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (String(url).includes("/failure.json")) {
        return new Response(JSON.stringify({ failing: [] }), { status: 200 });
      }
      if (String(url).includes("/checks/")) {
        return new Response(JSON.stringify(check), { status: 200 });
      }
      if (String(url).endsWith("/definition")) {
        return new Response(definition);
      }
      return new Response(JSON.stringify(run), { status: 200 });
    }),
  );
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LocationProbe />
      <Routes>{runRoutes}</Routes>
    </MemoryRouter>,
  );
}

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location-search">{location.search}</output>;
}

describe("run report tree", () => {
  it("shows recorded branch, PR and CI link in the run header", async () => {
    stub({
      ...RUN,
      branch: "feature/login",
      pr: "42",
      ci_url: "https://github.com/acme/app/actions/runs/123",
    });
    renderAt("/run/R1");
    expect(await screen.findByText("feature/login")).toBeTruthy();
    expect(screen.getByText("PR #42")).toBeTruthy();
    expect(screen.getByRole("link", { name: "CI" }).getAttribute("href")).toBe(
      "https://github.com/acme/app/actions/runs/123",
    );
  });

  it("renders parent children in order and tree failures without the empty-criteria message", async () => {
    const checkTotals = { pass: 0, fail: 1, inconclusive: 0, pending: 0, total: 1 };
    const children: RunDetail["children"] = [
      {
        run_id: "C1", verification: "first", verdict: "fail", status: "finished",
        duration_ms: 100, check_totals: checkTotals,
      },
      {
        run_id: "C2", verification: "second", verdict: "pass", status: "finished",
        duration_ms: 100, check_totals: checkTotals,
      },
    ];
    const parent = {
      ...RUN, run_id: "P", verification: "suite", verdict: "fail", criteria: [], children,
    };
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (String(url).includes("/failure.json")) {
        return new Response(JSON.stringify({ failing: [{ run_id: "C1", verification: "first", criterion_id: "AC-1", check_id: "AC-1.1" }] }));
      }
      return new Response(JSON.stringify(parent));
    }));
    renderAt("/run/P");
    expect((await screen.findByRole("link", { name: "first" })).getAttribute("href")).toBe("/run/C1");
    const firstFailure = await screen.findByRole("link", { name: /first · AC-1::AC-1.1/ });
    expect(firstFailure.getAttribute("href")).toBe(`/run/C1/check/${encodeURIComponent("AC-1::AC-1.1")}`);
    await waitFor(() => expect(screen.queryByText(/No criteria recorded/)).toBeNull());
    const rows = screen.getByRole("list", { name: "Runs" });
    expect(rows.textContent?.indexOf("first")).toBeLessThan(rows.textContent?.indexOf("second") ?? 0);
    const failureList = screen.getByRole("list", { name: "Failures" });
    expect(failureList.textContent).toContain("first · AC-1::AC-1.1");
  });

  it("keeps the single-leaf empty-criteria page message", async () => {
    stub({ ...RUN, criteria: [] });
    renderAt("/run/R1");
    expect(await screen.findByText(/No criteria recorded/)).toBeTruthy();
  });

  it("pulls the run workspace up into the app-shell vertical inset", async () => {
    stub();
    const { container } = renderAt("/run/R1");
    // The workspace reclaims the shell's py-6/md:py-8 padding (-my-6/md:-my-8)
    // so the sticky header sits flush under the top bar and the document
    // gains no body-level scrollbar (issue #333). A top-only reclaim leaves
    // an 8px band and a ~5px overflow at desktop.
    await waitFor(() =>
      expect(container.querySelector(".run-workspace")).toBeTruthy(),
    );
    const workspace = container.querySelector(".run-workspace");
    expect(workspace?.className).toContain("-my-6");
    expect(workspace?.className).toContain("md:-my-8");
  });

  it("renders the run verdict inside a heading", async () => {
    stub();
    renderAt("/run/R1");
    // The run header is a heading carrying the verdict word, then the
    // verification and run number on the same line (#563, #694) — the
    // self-verification VD asserts the verdict is rendered inside a
    // heading.
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: /^Failed\s*pegasus-register\s*#1$/ }),
      ).toBeTruthy(),
    );
  });

  it("keeps the criteria tree in Results and names each check link by its id", async () => {
    stub();
    renderAt("/run/R1/results");
    const tree = await screen.findByTestId("run-tree");
    // Every check link is present without interaction, and its accessible
    // name is exactly the check id (no verdict text bleeding in).
    expect(within(tree).getByRole("link", { name: "AC-5.1" })).toBeTruthy();
    expect(within(tree).getByRole("link", { name: "AC-5.2" })).toBeTruthy();
    expect(within(tree).getByRole("link", { name: "AC-7.1" })).toBeTruthy();
    expect(within(tree).getByRole("link", { name: "AC-6.1" })).toBeTruthy();
    // #503/#436 guard: R3 must not have touched the check link's
    // `aria-label` — the self-verification VD locates `role: link, name:
    // <check id>`, and `title` on an element that already carries
    // `aria-label` does not change the accessible name, but altering
    // `aria-label` itself would break that VD.
    expect(
      within(tree).getByRole("link", { name: "AC-5.1" }).getAttribute("aria-label"),
    ).toBe("AC-5.1");
    expect(screen.getByRole("tab", { name: "Results" }).getAttribute("aria-selected")).toBe(
      "true",
    );
    expect(
      screen.getAllByTestId("check-children").every((group) =>
        group.className.includes("ml-8"),
      ),
    ).toBe(true);
    expect(
      screen.getAllByTestId("criterion-parent").every((parent) =>
        parent.className.includes("md:sticky"),
      ),
    ).toBe(true);
  });

  it("shows status-check counts and filters the tree by multiple active chips", async () => {
    stub();
    renderAt("/run/R1/results");
    const tree = await screen.findByTestId("run-tree");
    const pass = screen.getByTestId("suite-filter-pass");
    const fail = screen.getByTestId("suite-filter-fail");
    const inconclusive = screen.getByTestId("suite-filter-inconclusive");
    const rail = tree.closest(".run-results-rail");

    expect(rail).toBe(tree);
    expect(rail?.className).toContain("md:overflow-y-auto");
    expect(rail?.contains(pass)).toBe(false);
    expect(tree.className).toContain("pb-6");

    expect(pass.textContent).toContain("2");
    expect(fail.textContent).toContain("1");
    expect(inconclusive.textContent).toContain("1");

    fireEvent.click(fail);
    expect(fail.getAttribute("aria-pressed")).toBe("true");
    expect(within(tree).getByRole("link", { name: "AC-5.1" })).toBeTruthy();
    expect(within(tree).queryByRole("link", { name: "AC-5.2" })).toBeNull();
    expect(within(tree).queryByRole("link", { name: "AC-7.1" })).toBeNull();

    fireEvent.click(inconclusive);
    expect(inconclusive.getAttribute("aria-pressed")).toBe("true");
    expect(within(tree).getByRole("link", { name: "AC-7.1" })).toBeTruthy();
    expect(within(tree).queryByRole("link", { name: "AC-6.1" })).toBeNull();

    fireEvent.click(fail);
    fireEvent.click(pass);
    expect(within(tree).getByRole("link", { name: "AC-5.2" })).toBeTruthy();
    expect(within(tree).getByRole("link", { name: "AC-6.1" })).toBeTruthy();
    expect(within(tree).queryByRole("link", { name: "AC-5.1" })).toBeNull();
  });

  it("gives Summary and Definition full width without the Results tree", async () => {
    stub();
    const summary = renderAt("/run/R1");
    await screen.findByTestId("run-summary");
    expect(screen.queryByTestId("run-tree")).toBeNull();
    expect(screen.getByRole("tab", { name: "Summary" }).getAttribute("aria-selected")).toBe(
      "true",
    );
    summary.unmount();

    renderAt("/run/R1/definition");
    await screen.findByTestId("vd-yaml");
    expect(screen.queryByTestId("run-tree")).toBeNull();
    expect(
      screen.getByRole("tab", { name: "Definition" }).getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("keeps an unavailable Definition tab keyboard discoverable", async () => {
    stub({ ...RUN, has_definition: false });
    renderAt("/run/R1");
    await screen.findByTestId("run-summary");

    const definition = screen.getByRole("tab", { name: "Definition" });
    expect(definition.getAttribute("aria-disabled")).toBe("true");
    expect(definition.getAttribute("tabindex")).toBe("0");
    expect(screen.queryByRole("link", { name: "raw", exact: true })).toBeNull();
    expect(
      vi.mocked(fetch).mock.calls.some(([url]) => String(url).endsWith("/definition")),
    ).toBe(false);
  });

  it("shows an unavailable Definition on a direct link without requesting it", async () => {
    stub({ ...RUN, has_definition: false });
    renderAt("/run/R1/definition");

    expect(await screen.findByText("No recorded Definition snapshot is available for this run.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "raw", exact: true })).toBeNull();
    expect(
      vi.mocked(fetch).mock.calls.some(([url]) => String(url).endsWith("/definition")),
    ).toBe(false);
  });

  it("makes an inconclusive criterion with no checks navigable", async () => {
    stub({
      ...RUN,
      criteria: [
        ...RUN.criteria,
        {
          id: "AC-8",
          verdict: "inconclusive:empty_aggregation",
          checks: [],
        },
      ],
    });
    renderAt("/run/R1/results");
    const tree = await screen.findByTestId("run-tree");
    expect(screen.getByTestId("suite-filter-inconclusive").textContent).toContain("1");
    fireEvent.click(screen.getByTestId("suite-filter-inconclusive"));
    const criterion = within(tree).getByRole("link", { name: /AC-8/ });
    fireEvent.click(criterion);
    const detail = await screen.findByTestId("criterion-detail");
    expect(detail.textContent).toContain("No checks were recorded");
    expect(detail.textContent).toContain("empty aggregation");
  });

  it("renders labeled check metadata and a collapsed delivery-web span", async () => {
    stub(RUN, {
      ...CHECK,
      spans: [
        { seq: 1, layer: "ui", ok: true },
        { seq: 2, layer: "ui", ok: true },
        { seq: 3, layer: "api", ok: true },
        { seq: 4, layer: "data", ok: false, detail: "query failed" },
        { seq: 5, layer: "data", ok: true },
        { seq: 6, layer: "runtime", ok: true },
      ],
    });
    renderAt("/run/R1/check/AC-5%3A%3AAC-5.1");

    const metadata = await screen.findByTestId("check-metadata");
    expect(within(metadata).getByTestId("metadata-criterion").textContent).toBe("AC-5");
    expect(within(metadata).getByTestId("metadata-check-id").textContent).toBe("AC-5.1");
    expect(within(metadata).getByTestId("metadata-duration").textContent).toBe("20ms");
    const span = within(metadata).getByTestId("metadata-layer-span");
    expect(span.querySelectorAll(".span-node")).toHaveLength(4);
    expect(span.textContent).toContain("ui2 steps");
    expect(span.textContent).toContain("api");
    expect(span.textContent).toContain("db2 steps");
    expect(span.textContent).toContain("runtime");
  });

  it("totals the run's checks by verdict family in the summary tiles", async () => {
    stub();
    renderAt("/run/R1");
    await waitFor(() => expect(screen.getByTestId("run-summary")).toBeTruthy());
    expect(screen.getByTestId("checks-pass").textContent).toContain("2");
    expect(screen.getByTestId("checks-fail").textContent).toContain("1");
    expect(screen.getByTestId("checks-inconclusive").textContent).toContain("1");
  });

  it("labels criterion counts separately when a criterion has no checks", async () => {
    stub({
      ...RUN,
      criteria: [
        ...RUN.criteria,
        {
          id: "AC-8",
          verdict: "inconclusive:empty_aggregation",
          checks: [],
        },
      ],
    });
    renderAt("/run/R1");
    await waitFor(() => expect(screen.getByTestId("run-summary")).toBeTruthy());

    expect(screen.getByTestId("checks-inconclusive").textContent).toContain("1");
    expect(screen.getByTestId("criteria-inconclusive").textContent).toContain(
      "2",
    );
    const criteria = screen.getByRole("region", { name: "Criteria" });
    expect(within(criteria).getByText("4 total")).toBeTruthy();
  });

  it("keeps long run inputs in a closed, wrapping disclosure", async () => {
    const longSelector =
      "body > div.min-w-0 > div.transition-all:nth-of-type(2)";
    stub({
      ...RUN,
      inputs: { assistant_message_css: longSelector },
    });
    renderAt("/run/R1");
    const summary = await screen.findByTestId("run-summary");
    const details = within(summary)
      .getByText("Run configuration")
      .closest("details");

    expect(details?.open).toBe(false);
    const value = within(details as HTMLElement).getByText(
      JSON.stringify(longSelector),
    );
    expect(value.className).toContain("break-all");
  });

  it("marks the open check active in the rail on the check page", async () => {
    stub();
    const { container } = renderAt("/run/R1/check/AC-5%3A%3AAC-5.1");
    const tree = await screen.findByTestId("run-tree");
    expect(tree.className).toContain("max-w-full");
    expect(tree.className).toContain("overflow-x-hidden");
    expect(tree.className).toContain("overflow-x-clip");
    const grid = container.querySelector(".run-results-grid") as HTMLElement;
    const rail = container.querySelector(".run-results-rail") as HTMLElement;
    const detail = container.querySelector(".run-results-detail") as HTMLElement;
    // Mobile-first: one-column source order. Desktop adds two columns and
    // independently scrollable panes without introducing fixed-width overflow.
    expect(grid.className).toContain("min-w-0");
    // #436: the rail's column width now comes from the `--run-rail-width`
    // custom property (default 17rem) so the splitter can drive it live.
    expect(grid.className).toContain(
      "md:grid-cols-[var(--run-rail-width,17rem)_0.75rem_minmax(0,1fr)]",
    );
    expect(rail.className).toContain("md:overflow-y-auto");
    expect(detail.className).toContain("md:overflow-y-auto");
    const active = within(tree).getByRole("link", { name: "AC-5.1" });
    expect(active.getAttribute("aria-current")).toBe("page");
    // A sibling check is not marked active.
    expect(
      within(tree).getByRole("link", { name: "AC-5.2" }).getAttribute("aria-current"),
    ).toBeNull();
  });

  it("stacks step headers below check context without clipping timestamps", async () => {
    let resize: ResizeObserverCallback | undefined;
    const observeContext = vi.fn();
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback: ResizeObserverCallback) {
        resize = callback;
      }
      observe = observeContext;
      disconnect = vi.fn();
    });
    stub();
    const { container } = renderAt("/run/R1/check/AC-5%3A%3AAC-5.1");
    await waitFor(() => expect(container.querySelector(".step-summary")).toBeTruthy());
    const surface = container.querySelector(".run-detail-surface") as HTMLElement;
    const context = container.querySelector(".check-context") as HTMLElement;
    const summary = container.querySelector(".step-summary") as HTMLElement;
    // CHECK's one step carries a failing judgment, so it auto-expands
    // (Allure-style) — and #503/#435 drops the summary's own sticky pin
    // while a step is OPEN (it must never permanently cover the tail of
    // its own body). Close it first: this test is about the pinned
    // (closed) styling, which still applies to every step by default.
    expect((container.querySelector('[data-testid="step-group"] > details') as HTMLDetailsElement).open).toBe(true);
    fireEvent.click(summary);
    await waitFor(() =>
      expect((container.querySelector('[data-testid="step-group"] > details') as HTMLDetailsElement).open).toBe(false),
    );
    Object.defineProperty(context, "offsetHeight", { configurable: true, value: 218 });
    resize?.([], {} as ResizeObserver);

    expect(observeContext).toHaveBeenCalledWith(context);
    expect(surface.style.getPropertyValue("--check-context-height")).toBe("218px");
    expect(summary.className).toContain("md:top-[var(--check-context-height)]");
    expect(context.className).toContain("md:z-20");
    expect(summary.className).toContain("md:z-10");
    expect(summary.querySelector(".ev-time")?.className).toContain("min-w-max");
  });

  it("expands only the active check into status-propagated step links", async () => {
    stub();
    renderAt("/run/R1/check/AC-5%3A%3AAC-5.1?step=open-page");
    const tree = await screen.findByTestId("run-tree");
    await waitFor(() => expect(within(tree).getByRole("link", { name: "open-page" })).toBeTruthy());
    expect(screen.getAllByTestId("step-children")).toHaveLength(1);
    const step = within(tree).getByRole("link", { name: "open-page" });
    expect(step.getAttribute("aria-current")).toBe("step");
    expect(step.textContent).toContain("fail");
    expect(
      screen.getAllByTestId("step-layer").some((badge) => badge.textContent === "ui"),
    ).toBe(true);
    // #436: the rail step link truncates and had no hover fallback at
    // all — `title` now mirrors its (unchanged) `aria-label`, so a
    // truncated label is still readable on hover, without touching the
    // accessible name itself.
    expect(step.getAttribute("title")).toBe("open-page");
    expect(step.getAttribute("title")).toBe(step.getAttribute("aria-label"));
  });

  it("scrolls rail selections below small and large measured sticky contexts", async () => {
    let resize: ResizeObserverCallback | undefined;
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback: ResizeObserverCallback) { resize = callback; }
      observe = vi.fn();
      disconnect = vi.fn();
    });
    const scrollTo = vi.fn();
    stub(RUN, TRIAGE_CHECK);
    const { container } = renderAt("/run/R1/check/AC-5%3A%3AAC-5.1");
    const rail = await screen.findByTestId("run-tree");
    await waitFor(() => expect(container.querySelectorAll("[data-step-index]")).toHaveLength(3));
    const detail = container.querySelector(".run-results-detail") as HTMLElement;
    const context = container.querySelector(".check-context") as HTMLElement;
    Object.assign(detail, { scrollTo, scrollTop: 20 });
    vi.spyOn(detail, "getBoundingClientRect").mockReturnValue({ top: 10 } as DOMRect);

    for (const [height, name, top] of [[48, "submit-form", 210], [196, "ui/wait #2", 410]] as const) {
      Object.defineProperty(context, "offsetHeight", { configurable: true, value: height });
      resize?.([], {} as ResizeObserver);
      const target = container.querySelector(`[data-step-index="${name === "submit-form" ? 1 : 2}"]`) as HTMLElement;
      vi.spyOn(target, "getBoundingClientRect").mockReturnValue({ top } as DOMRect);
      fireEvent.click(within(rail).getByRole("link", { name }));
      await waitFor(() => expect(scrollTo).toHaveBeenLastCalledWith({
        top: 20 + top - 10 - height,
        behavior: "auto",
      }));
      expect(target.className).toContain("step-selected");
    }
  });

  it("updates scroll selection without changing step disclosure", async () => {
    stub(RUN, TRIAGE_CHECK);
    const { container } = renderAt("/run/R1/check/AC-5%3A%3AAC-5.1?step=open-page");
    const rail = await screen.findByTestId("run-tree");
    await waitFor(() => expect(container.querySelectorAll("[data-step-index]")).toHaveLength(3));
    const detail = container.querySelector(".run-results-detail") as HTMLElement;
    const groups = container.querySelectorAll<HTMLElement>("[data-step-index]");
    const disclosures = [...groups].map((group) =>
      group.querySelector<HTMLDetailsElement>(":scope > details")!);
    expect(disclosures.map((item) => item.open)).toEqual([true, true, false]);
    vi.spyOn(detail, "getBoundingClientRect").mockReturnValue({ top: 0 } as DOMRect);
    vi.spyOn(groups[0], "getBoundingClientRect").mockReturnValue({ top: -100 } as DOMRect);
    vi.spyOn(groups[1], "getBoundingClientRect").mockReturnValue({ top: -50 } as DOMRect);
    vi.spyOn(groups[2], "getBoundingClientRect").mockReturnValue({ top: -1 } as DOMRect);
    fireEvent.scroll(detail);
    await waitFor(() => expect(within(rail).getByRole("link", { name: "ui/wait #2" }).getAttribute("aria-current")).toBe("step"));
    expect(container.querySelector('[data-step-index="2"]')?.className).toContain("step-selected");
    expect(screen.getByTestId("location-search").textContent).toContain("step=2");
    expect(disclosures.map((item) => item.open)).toEqual([true, true, false]);

    fireEvent.keyDown(within(rail).getByRole("link", { name: "ui/wait #2" }), {
      key: "ArrowUp",
    });
    await waitFor(() => expect(
      within(rail).getByRole("link", { name: "submit-form" }).getAttribute("aria-current"),
    ).toBe("step"));
  });

  it("does not re-snap the scroller when scrolling up moves the selection back (#525)", async () => {
    stub(RUN, TRIAGE_CHECK);
    const { container } = renderAt("/run/R1/check/AC-5%3A%3AAC-5.1?step=2");
    const rail = await screen.findByTestId("run-tree");
    await waitFor(() => expect(container.querySelectorAll("[data-step-index]")).toHaveLength(3));
    const detail = container.querySelector(".run-results-detail") as HTMLElement;
    // Installed after the deep-link mount snap, so it only observes
    // scroll-triggered calls.
    const scrollTo = vi.fn();
    Object.assign(detail, { scrollTo, scrollTop: 20 });
    vi.spyOn(detail, "getBoundingClientRect").mockReturnValue({ top: 0 } as DOMRect);
    const groups = container.querySelectorAll<HTMLElement>("[data-step-index]");
    // Scrolling up: step 2 (currently selected) has scrolled past the
    // sticky threshold and step 1 is now the one whose top sits at/above it.
    vi.spyOn(groups[0], "getBoundingClientRect").mockReturnValue({ top: -100 } as DOMRect);
    vi.spyOn(groups[1], "getBoundingClientRect").mockReturnValue({ top: -50 } as DOMRect);
    vi.spyOn(groups[2], "getBoundingClientRect").mockReturnValue({ top: 60 } as DOMRect);
    fireEvent.scroll(detail);
    await waitFor(() => expect(
      within(rail).getByRole("link", { name: "submit-form" }).getAttribute("aria-current"),
    ).toBe("step"));
    expect(screen.getByTestId("location-search").textContent).toContain("step=submit-form");
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("still scrolls the next navigation once a scroll-originated selection settles (#525)", async () => {
    stub(RUN, TRIAGE_CHECK);
    const { container } = renderAt("/run/R1/check/AC-5%3A%3AAC-5.1?step=2");
    const rail = await screen.findByTestId("run-tree");
    await waitFor(() => expect(container.querySelectorAll("[data-step-index]")).toHaveLength(3));
    const detail = container.querySelector(".run-results-detail") as HTMLElement;
    const scrollTo = vi.fn();
    Object.assign(detail, { scrollTo, scrollTop: 20 });
    vi.spyOn(detail, "getBoundingClientRect").mockReturnValue({ top: 0 } as DOMRect);
    const groups = container.querySelectorAll<HTMLElement>("[data-step-index]");
    vi.spyOn(groups[0], "getBoundingClientRect").mockReturnValue({ top: -100 } as DOMRect);
    vi.spyOn(groups[1], "getBoundingClientRect").mockReturnValue({ top: -50 } as DOMRect);
    vi.spyOn(groups[2], "getBoundingClientRect").mockReturnValue({ top: 60 } as DOMRect);
    fireEvent.scroll(detail);
    await waitFor(() => expect(
      within(rail).getByRole("link", { name: "submit-form" }).getAttribute("aria-current"),
    ).toBe("step"));
    expect(scrollTo).not.toHaveBeenCalled();

    // Let the scroll-key state settle: the caller clears it a render after
    // the selection changes, so `selectedFromScroll` flips back to false
    // with selectedStep/selectedNodeKey unchanged. A stale "consumed once"
    // flag would leave the *next* selection change skipped; a value
    // re-derived every render must not scroll on this settling render
    // either, since nothing about the target actually moved.
    await act(async () => {});
    expect(scrollTo).not.toHaveBeenCalled();

    // The next real navigation — a rail click to a different step — must
    // still scroll into place.
    vi.spyOn(groups[0], "getBoundingClientRect").mockReturnValue({ top: 210 } as DOMRect);
    fireEvent.click(within(rail).getByRole("link", { name: "open-page" }));
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith({
      top: 20 + 210 - 0 - 0,
      behavior: "auto",
    }));
  });

  it("keeps raw step data expansion local to one step and resets it on a new run", async () => {
    stub(RUN, TRIAGE_CHECK);
    const first = renderAt("/run/R1/check/AC-5%3A%3AAC-5.1?step=open-page");
    const raws = await screen.findAllByTestId("step-raw") as HTMLDetailsElement[];
    expect(raws.every((raw) => !raw.open)).toBe(true);
    fireEvent.click(within(raws[0]).getByText(/Raw step data/));
    await waitFor(() => expect(raws[0].open).toBe(true));
    expect(raws.slice(1).every((raw) => !raw.open)).toBe(true);
    fireEvent.click((await screen.findByTestId("run-tree")).querySelector('[aria-label="submit-form"]')!);
    await waitFor(() => expect(
      (screen.getAllByTestId("step-raw")[0] as HTMLDetailsElement).open,
    ).toBe(true));
    expect(screen.getAllByTestId("step-raw").slice(1).every(
      (raw) => !(raw as HTMLDetailsElement).open,
    )).toBe(true);
    first.unmount();
    renderAt("/run/R2/check/AC-5%3A%3AAC-5.1?step=open-page");
    await waitFor(() => expect(screen.getAllByTestId("step-raw").every((raw) => !(raw as HTMLDetailsElement).open)).toBe(true));
  });

  it("shows authored references beside resolved parameters without duplicating literals", async () => {
    const check = {
      ...TRIAGE_CHECK,
      verdict: "pass",
      timeline: [
        {
          seq: 1,
          ts: "t1",
          kind: "step_started",
          criterion_id: "AC-5",
          check_id: "AC-5.1",
          step_index: 0,
          uses: "ui/click",
          with: { locator: { role: "button", name: "Submit" } },
        },
        { seq: 2, ts: "t2", kind: "step_finished", step_index: 0, outcome: "ok" },
        {
          seq: 3,
          ts: "t3",
          kind: "step_started",
          criterion_id: "AC-5",
          check_id: "AC-5.1",
          step_index: 1,
          uses: "ui/navigate",
          with: { url: "https://example.test/login" },
        },
        { seq: 4, ts: "t4", kind: "step_finished", step_index: 1, outcome: "ok" },
      ],
    };
    stub(RUN, check, `
criteria:
  - id: AC-5
    checks:
      - id: AC-5.1
        steps:
          - id: submit
            uses: ui/click
            with:
              locator: $pages.login.submit
          - id: literal
            uses: ui/navigate
            with:
              url: https://example.test/login
`);
    const { container } = renderAt("/run/R1/check/AC-5%3A%3AAC-5.1");
    await waitFor(() => expect(container.querySelectorAll(".ev-detail-text")).toHaveLength(2));
    const details = container.querySelectorAll<HTMLElement>(".ev-detail-text");

    expect(details[0].textContent).toContain("locator=$pages.login.submit →");
    expect(details[0].textContent).toContain('{"role":"button","name":"Submit"}');
    expect(details[1].textContent?.match(/https:\/\/example\.test\/login/g)).toHaveLength(1);
  });

  it("renders a video-relative step timeline that seeks and selects markers", async () => {
    const shot = "a".repeat(64);
    const video = "b".repeat(64);
    stub(RUN, {
      ...CHECK,
      timeline: [
        ...CHECK.timeline,
        {
          seq: 4,
          ts: "2026-07-22T14:03:00.021Z",
          kind: "step_started",
          criterion_id: "AC-5",
          check_id: "AC-5.1",
          step_index: 1,
          uses: "ui/click",
        },
        {
          seq: 5,
          ts: "2026-07-22T14:03:00.030Z",
          kind: "step_finished",
          step_index: 1,
          outcome: "ok",
        },
      ],
      replay: {
        version: 1,
        clock: "monotonic",
        duration_ms: 4_000,
        steps: [
          {
            step_index: 1,
            started_ms: 3_000,
            finished_ms: 4_000,
          },
          {
            step_index: 0,
            started_ms: 1_200,
            finished_ms: 2_000,
            screenshot: { id: shot, kind: "capture/step-screenshot", url: "shot.png" },
          },
        ],
        network: [
          { method: "GET", url: "/inside", status: 200, started_ms: 1_300, duration_ms: 200, wait_ms: 100, receive_ms: 100 },
          { method: "GET", url: "/outside", status: 200, started_ms: 4_500, duration_ms: 100, wait_ms: 100, receive_ms: 0 },
        ],
        performance: [
          { kind: "navigation", name: "document", started_ms: 1_300, duration_ms: 300 },
          { kind: "resource", name: "late", started_ms: 4_500, duration_ms: 100 },
        ],
        video: {
          started_ms: 1_000,
          finished_ms: 5_000,
          artifact: { id: video, kind: "capture/video", url: "replay.webm" },
        },
      },
    });
    renderAt(
      "/run/R1/check/AC-5%3A%3AAC-5.1?step=open-page&view=replay&inspector=performance",
    );
    const replay = await screen.findByTestId("replay");
    expect(within(replay).getByRole("img", { name: "Step open-page screenshot" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Replay" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tab", { name: "Performance" }).getAttribute("aria-selected")).toBe(
      "true",
    );
    expect(within(screen.getByTestId("replay-performance")).getByText("document")).toBeTruthy();
    expect(within(replay).queryByText("late")).toBeNull();

    fireEvent.click(within(replay).getByRole("button", { name: "Video" }));
    const replayVideo = replay.querySelector("video.replay-video") as HTMLVideoElement;
    expect(replayVideo).toBeTruthy();
    expect(replayVideo.getAttribute("src")).toBe("replay.webm");
    // The selected step starts 200ms after the video, not at absolute
    // monotonic clock 1.2s.
    expect(replayVideo.currentTime).toBeCloseTo(0.2);

    const timeline = within(replay).getByTestId("replay-step-timeline");
    const markers = within(timeline).getAllByRole("button");
    expect(markers.map((marker) => marker.getAttribute("aria-label"))).toEqual([
      "Seek to step open-page",
      "Seek to step submit-form",
    ]);
    expect(parseFloat(markers[0].style.left)).toBeCloseTo(5);
    expect(parseFloat(markers[0].style.width)).toBeCloseTo(20);
    expect(markers[0].classList.contains("on")).toBe(true);
    expect(markers[0].getAttribute("aria-pressed")).toBe("true");

    // Loaded media duration is the more accurate pixel scale: 200ms into
    // a real 5s video maps to 4%, rather than the model span's 5%.
    Object.defineProperty(replayVideo, "duration", { configurable: true, value: 5 });
    fireEvent.loadedMetadata(replayVideo);
    await waitFor(() => expect(parseFloat(markers[0].style.left)).toBeCloseTo(4));
    expect(parseFloat(markers[0].style.width)).toBeCloseTo(16);

    fireEvent.click(markers[1]);
    expect(replayVideo.currentTime).toBeCloseTo(2);
    await waitFor(() =>
      expect(screen.getByTestId("location-search").textContent).toContain("step=submit-form"),
    );
    expect(markers[1].classList.contains("on")).toBe(true);
    expect(markers[0].classList.contains("on")).toBe(false);

    // Playback follows the clock window locally without rewriting the
    // addressable selection or adding navigation churn.
    replayVideo.currentTime = 0.5;
    fireEvent.timeUpdate(replayVideo);
    await waitFor(() => expect(markers[0].classList.contains("on")).toBe(true));
    expect(within(replay).getByText("Step open-page")).toBeTruthy();
    expect(screen.getByTestId("location-search").textContent).toContain("step=submit-form");

    // In the gap after open-page and before submit-form, playback holds
    // the last step that started instead of reverting to the selection.
    replayVideo.currentTime = 1.5;
    fireEvent.timeUpdate(replayVideo);
    await waitFor(() => expect(markers[0].getAttribute("aria-pressed")).toBe("true"));
    expect(markers[0].classList.contains("on")).toBe(true);
    expect(markers[1].classList.contains("on")).toBe(false);

    fireEvent.click(markers[0]);
    // After the final step finishes, playback keeps the highest-index
    // marker active through the video's trailing dead-time.
    replayVideo.currentTime = 4.5;
    fireEvent.timeUpdate(replayVideo);
    await waitFor(() => expect(markers[1].getAttribute("aria-pressed")).toBe("true"));
    expect(markers[1].classList.contains("on")).toBe(true);
    expect(markers[0].classList.contains("on")).toBe(false);

    fireEvent.click(screen.getByRole("tab", { name: "Network" }));
    const network = await screen.findByTestId("replay-network");
    expect(within(network).getByText("/inside")).toBeTruthy();
    expect(within(network).queryByText("/outside")).toBeNull();
  });
  it("labels named steps and switches independent browser replays", async () => {
    const sessions = ["admin", "user1"].map((session, step_index) => ({
      session, version: 1, clock: "monotonic", duration_ms: 100,
      steps: [{ step_index, started_ms: 0, finished_ms: 100,
        screenshot: { id: session, kind: "capture/step-screenshot", url: `${session}.png`, session } }],
      network: [{ method: "GET", url: `http://app/${session}`, status: 200,
        started_ms: 1, duration_ms: 2, wait_ms: 1, receive_ms: 1 }],
      performance: [],
    }));
    stub(RUN, { ...CHECK, sessions, timeline: CHECK.timeline.map((event) => ({ ...event, session: "admin" })) });
    renderAt("/run/R1/check/AC-5%3A%3AAC-5.1?view=replay&session=user1&step=open-page");
    const selector = await screen.findByRole("combobox", { name: "Browser session" });
    expect(screen.getAllByTestId("step-session").some((badge) => badge.textContent === "admin")).toBe(true);
    expect(within(screen.getByTestId("replay-network")).getByText("http://app/admin")).toBeTruthy();
    fireEvent.change(selector, { target: { value: "user1" } });
    await waitFor(() => expect(within(screen.getByTestId("replay-network")).getByText("http://app/user1")).toBeTruthy());
    expect(within(screen.getByTestId("replay-network")).queryByText("http://app/admin")).toBeNull();
    expect(screen.getByTestId("replay").querySelector("img")?.getAttribute("src")).toBe("user1.png");
  });

});

describe("persistent run scaffold (#694)", () => {
  const runFetches = () =>
    (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.filter(
      ([url]) => String(url) === "api/runs/R1.json",
    );

  it("fetches the run once and keeps one header across tab and rail navigation", async () => {
    stub();
    renderAt("/run/R1");
    const band = await screen.findByTestId("verdict-band");
    fireEvent.click(screen.getByRole("tab", { name: "Results" }));
    const tree = await screen.findByTestId("run-tree");
    fireEvent.click(within(tree).getByRole("link", { name: "AC-6.1" }));
    await waitFor(() =>
      expect(within(tree).getByRole("link", { name: "AC-6.1" }).getAttribute("aria-current")).toBe("page"),
    );
    fireEvent.click(within(tree).getByRole("link", { name: /^AC-7(?!\.)/ }));
    expect(await screen.findByTestId("criterion-detail")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Summary" }));
    expect(await screen.findByTestId("run-summary")).toBeTruthy();
    // A remounted scaffold would refetch and render a new header node.
    expect(screen.getByTestId("verdict-band")).toBe(band);
    expect(runFetches()).toHaveLength(1);
  });

  it("keeps rail group state while moving between checks", async () => {
    stub();
    renderAt("/run/R1/check/AC-5%3A%3AAC-5.1");
    const tree = await screen.findByTestId("run-tree");
    fireEvent.click(within(tree).getByRole("button", { name: "Collapse AC-6" }));
    expect(within(tree).queryByRole("link", { name: "AC-6.1" })).toBeNull();
    fireEvent.click(within(tree).getByRole("link", { name: "AC-5.2" }));
    await waitFor(() =>
      expect(within(tree).getByRole("link", { name: "AC-5.2" }).getAttribute("aria-current")).toBe("page"),
    );
    expect(screen.getByTestId("run-tree")).toBe(tree);
    expect(within(tree).queryByRole("link", { name: "AC-6.1" })).toBeNull();
  });

  it("keeps the previous check on screen until the next one loads", async () => {
    // Both the pane and the rail fetch the newly selected check.
    const pending: (() => void)[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const path = String(url);
        if (path.includes("/failure.json")) return new Response(JSON.stringify({ failing: [] }));
        if (path.endsWith("/definition")) return new Response(DEFINITION);
        if (path.includes(encodeURIComponent("AC-5::AC-5.2"))) {
          await new Promise<void>((resolve) => {
            pending.push(resolve);
          });
          return new Response(JSON.stringify({ ...CHECK, check_id: "AC-5.2", verdict: "pass" }));
        }
        if (path.includes("/checks/")) return new Response(JSON.stringify(CHECK));
        return new Response(JSON.stringify(RUN));
      }),
    );
    renderAt("/run/R1/check/AC-5%3A%3AAC-5.1");
    const evidence = await screen.findByTestId("check-evidence");
    await waitFor(() => expect(evidence.textContent).toContain("AC-5.1"));
    fireEvent.click(within(screen.getByTestId("run-tree")).getByRole("link", { name: "AC-5.2" }));
    await waitFor(() => expect(pending.length).toBeGreaterThan(0));
    expect(screen.queryByText("Loading…")).toBeNull();
    expect(screen.getByTestId("check-evidence").getAttribute("aria-busy")).toBe("true");
    expect(screen.getByTestId("check-evidence").querySelector(".check-context h2")?.textContent).toContain("AC-5.1");
    await act(async () => {
      pending.forEach((resolve) => resolve());
    });
    await waitFor(() =>
      expect(screen.getByTestId("check-evidence").querySelector(".check-context h2")?.textContent).toContain("AC-5.2"),
    );
    expect(screen.getByTestId("check-evidence").getAttribute("aria-busy")).toBe("false");
  });

  it("collapses and expands every criterion group at once", async () => {
    stub();
    renderAt("/run/R1/results");
    const tree = await screen.findByTestId("run-tree");
    expect(screen.getAllByTestId("check-children")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Collapse all criteria" }));
    expect(screen.queryAllByTestId("check-children")).toHaveLength(0);
    expect(within(tree).getAllByRole("button", { name: /^Expand AC-/ })).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Expand all criteria" }));
    expect(screen.getAllByTestId("check-children")).toHaveLength(3);
  });
});
