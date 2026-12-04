import { describe, expect, it } from "vitest";
import { computeStats, flatLeaves, verificationSummaries } from "../stats";
import type { RunStatus, RunsListEntry } from "../api";

function leaf(
  run_id: string,
  verification: string,
  verdict: string | null,
  started_at: string | null,
  status: RunStatus = "finished",
): RunsListEntry {
  return {
    run_id,
    verification,
    run_number: 1,
    started_at,
    duration_ms: 1000,
    verdict,
    kind: "leaf",
    status,
  };
}

// A run-set (login, latest fails) + two standalone leaves, one running.
const entries: RunsListEntry[] = [
  {
    ...leaf("login", "login", "fail", "2026-06-10T10:00:00Z"),
    kind: "run-set",
    children: [
      leaf("r3", "login", "fail", "2026-06-10T10:00:00Z"),
      leaf("r2", "login", "pass", "2026-06-09T10:00:00Z"),
      leaf("r1", "login", "pass", "2026-06-08T10:00:00Z"),
    ],
  },
  leaf("api1", "api", "inconclusive:timeout", "2026-06-11T10:00:00Z"),
  leaf("live1", "checkout", null, "2026-06-12T10:00:00Z", "running"),
];

describe("flatLeaves", () => {
  it("flattens every recorded parent and descendant run", () => {
    const leaves = flatLeaves(entries);
    expect(leaves.map((l) => l.run_id).sort()).toEqual([
      "api1",
      "live1",
      "login",
      "r1",
      "r2",
      "r3",
    ]);
  });
});

describe("computeStats", () => {
  const s = computeStats(entries);

  it("tallies verdict families and running runs over every recorded run", () => {
    expect(s.total).toBe(6);
    expect(s.pass).toBe(2);
    expect(s.fail).toBe(2);
    expect(s.inconclusive).toBe(1);
    expect(s.running).toBe(1);
  });

  it("computes pass rate over decided runs only (excludes the live run)", () => {
    // 2 pass / (2 pass + 2 fail + 1 inconclusive) = 0.4
    expect(s.passRate).toBe(0.4);
  });

  it("counts a verification as failing when its latest run failed", () => {
    // login's newest leaf (r3) failed; api is inconclusive; checkout is live.
    expect(s.verifications).toBe(3);
    expect(s.failingVerifications).toBe(1);
  });

  it("orders recent newest-first and trend oldest→newest", () => {
    expect(s.recent[0].run_id).toBe("live1");
    expect(s.trend[s.trend.length - 1]).toBe(null); // newest is the live run
  });
});

describe("verificationSummaries", () => {
  const summaries = verificationSummaries(entries);

  it("groups top-level runs by verification, alphabetical, with latest lifecycle", () => {
    expect(summaries.map((v) => v.name)).toEqual(["api", "checkout", "login"]);
    const login = summaries.find((v) => v.name === "login")!;
    expect(login.runs).toBe(1);
    expect(login.latest?.run_id).toBe("login");
    expect(login.recentRuns.map((run) => run.verdict)).toEqual(["fail"]);
    const checkout = summaries.find((v) => v.name === "checkout")!;
    expect(checkout.status).toBe("running");
  });

  it("does not list child runs as verifications", () => {
    const nested = verificationSummaries([
      {
        ...leaf("manifest", "full-suite", "pass", "2026-06-12T10:00:00Z"),
        kind: "run-set",
        children: [
          leaf("manifest-child", "manifest-child", "pass", "2026-06-12T10:00:01Z"),
          {
            ...leaf("nested-invocation", "fixture", "fail", "2026-06-12T10:00:02Z"),
            parent_run_id: "manifest-child",
            origin: "invocation",
          },
        ],
      },
    ]);

    expect(nested.map((v) => v.name)).toEqual(["full-suite"]);
    expect(nested[0].runs).toBe(1);
    expect(nested[0].latest?.run_id).toBe("manifest");
  });
});
