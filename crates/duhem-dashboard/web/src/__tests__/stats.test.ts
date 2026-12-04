import { describe, expect, it } from "vitest";
import { flatLeaves } from "../stats";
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
