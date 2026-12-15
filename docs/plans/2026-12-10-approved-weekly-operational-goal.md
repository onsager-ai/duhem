# Duhem weekly operational goal — approved scope

**Pinned:** 2026-12-10

**Goal period:** week beginning 2026-12-07

**Approval:** Coase approved pinning this active weekly goal in Git on 2026-12-10.

This document records the active Duhem goal and its four operational criteria
from Ostrom. The metric is **receipt-backed operational criteria met**, with a
target of four criteria. Ostrom reported 2 of 4 at the time of this pin.

## Criteria

1. Verify actual audience URLs at delivery against the approved inventory, and
   record reasons for inaccessible destinations.
2. Replay provenance-verified historical producer data through the consumer
   and reject a known-bad revision.
3. Check the approved raw SHA-256 for every image slot in every owner-facing
   export at handoff. A mismatch blocks verification.
4. Gate 100% of Kirzner production releases after the approved release-gate
   cutoff this week, including v0.1.0, with SHA-matched receipts and live
   checks.

## Scoring and reporting

Award one point for each criterion supported by evidence. Empty cohorts and
pull requests alone earn no points. Report checked versus total releases and
exports, and verified versus required destinations. Keep skipped, pending, and
inaccessible items in the applicable denominators.

## Scope and holds

This pin records the approved goal; it does not authorize owner-only actions.
Those actions retain their separate approvals. Receipt implementation remains
held until its implementation spec receives Brooks review and approval before
build. Rollout is a separate approval.

The source goal is the active Duhem weekly goal in Ostrom for the week beginning
2026-12-07, read on 2026-12-10. Its current metric and four criteria are
recorded above; this pin does not create estimates, new due dates, or a
machine-readable plan-cases format.
