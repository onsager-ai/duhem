import type { RunsListEntry } from "./api";
import { verdictFamily } from "./ui";

export type Family = "pass" | "fail" | "inconclusive" | null;
export type FamilyCounts = Record<Exclude<Family, null>, number>;

export function countVerdictFamilies(
  verdicts: (string | null)[],
): FamilyCounts {
  const counts: FamilyCounts = { pass: 0, fail: 0, inconclusive: 0 };
  for (const verdict of verdicts) {
    const family = verdictFamily(verdict);
    if (family !== null) counts[family] += 1;
  }
  return counts;
}

// Flatten the recorded lineage tree to every real run. Run-set parents
// are no longer synthetic rollups: they are addressable recorded runs
// and therefore count alongside their descendants.
export function flatLeaves(entries: RunsListEntry[]): RunsListEntry[] {
  const out: RunsListEntry[] = [];
  for (const e of entries) {
    const { children, ...run } = e;
    out.push({ ...run, kind: "leaf" });
    out.push(...flatLeaves(children ?? []));
  }
  return out;
}
