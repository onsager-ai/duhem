# Duhem verification for approved plan cases

Draft for architecture review under decisions 3396 and 3399. An approved
milestone case is **Done** when Duhem verifies the entire mapped criterion
against the delivery the case is tracking. Ostrom reads that result when it
derives case status, completion time and the next case. [Ostrom’s lane health
proposal at the review pin][ostrom]

## Pin the case and the verification

- Identify the case by product repository, repository-relative
  `docs/plans/` path, full Git commit and stable case ID. Resolve Ostrom’s
  repository from approved lane scope and verify the approval applies to that
  exact plan pin. A revised pin needs its own match.
- Each case in the pinned plan links to one criterion by repository-relative
  VD leaf path, full VD commit and exact criterion ID, in the same product
  repository. Resolve the leaf and its imports from the pinned source. If it
  runs under a manifest, the reviewed invocation also pins that manifest
  context and its required gates. All resolved verification content must come
  from immutable inputs.
- Derive the required check IDs from **all** executable checks under the
  resolved criterion, including imported checks. No separate check roster in
  Ostrom. Missing or unreadable pins, missing or duplicate IDs, ambiguous
  resolution, and zero executable checks leave a named gap. Exact identifiers
  resolve the link. Duhem review establishes that the criterion and its
  assertions cover the case’s intent on the real delivery, including when
  conditional assertions may be skipped.

## Proposed read contract

An authenticated, read-only lookup takes the exact case, expected VD mapping
and expected delivery. The proposed response version is
`plan-case-receipt/v1`. The caller resolves the current delivery
from an authorized release, deployment or artifact source. Duhem independently
binds the run to what it actually exercised. A Git commit identifies a
revision, and a deployed case also needs the immutable deployment or artifact
identity and the environment required by the case. Attest that binding at
execution, including across deployment changes, through the reviewed
invocation or its authoritative target source. A branch name, CI URL,
mutable endpoint, or caller-supplied label alone leaves the binding unverified.

These are proposed response contents. Brooks reviews the wire format and the
trust path before implementation.

| Content | Meaning |
| --- | --- |
| Contract version, plan repository/path/commit/case ID, VD repository/path/commit/criterion ID | The resolved scope Ostrom matches against its approved plan. |
| Delivered repository/revision and applicable artifact or deployment ID and environment | The verified subject of the run and the scope of its result. |
| Logical run ID, leaf run ID when distinct, tool identity and version, authorized execution source, completion time in UTC | Trace to the Duhem execution. A CI job or attempt reference can identify the source when applicable. Completion comes from terminal evidence, independently of ingest time. |
| Criterion verdict, required check IDs with selection and final recorded verdicts, applicable required gate results | The coverage and gate metadata needed to establish case eligibility. An absent check outcome stays explicit. |
| Case result and reason, opaque Duhem evidence reference when available | `pass`, `fail`, `inconclusive`, or `missing` for an absent match. A failed or inconclusive check or gate can be identified by ID. The reference resolves under the evidence service’s own authorization. |

Derive this view from Duhem’s authoritative run evidence. The existing
[bundle and ingest contract][bundle] and [run records][store] provide a
run ID, verification path, verifier and target repository/revision,
terminal timestamps and optional CI context. Ingest carries the producer
version header. [Criterion and check events][events] supply verdicts and
check identity. [Run summaries][summary] and [`claim_scope`][scope]
describe coverage, exclusions and distinct recorded outcomes. Report totals
alone cannot establish exact passing check membership. Existing provenance
fields can be absent or supplied by the runner. A trusted ingestion and
execution scope must establish the case binding, actual deployment where
applicable, and tool provenance. An older record with insufficient
provenance or coverage remains unverified. Existing run shipping delivers
completed invocations. Proving that no newer authoritative attempt is pending
or missing requires coverage from the approved execution source.

Authorize Ostrom to read only the applicable projects and result metadata.
Keep receipt records and evidence in Duhem. Ostrom reads the projection,
shows the outcome and links to its evidence. The lookup carries no evidence
payloads, access material, or local store paths. A failed or unauthorized
read leaves verification pending.

## Decide whether the case passes

1. Use the latest authoritative attempt for the exact case, VD and delivered
   target, under the reviewed invocation. Order attempts by their trusted
   execution start, independent of arrival order and verdict. Resolve
   duplicates by logical run identity. Where a later authoritative attempt
   is known to be pending, aborted or missing evidence, surface that gap.
   If the source cannot establish the latest attempt or its order, return
   inconclusive. A newer fail or inconclusive for the same scope supersedes
   an older pass. Runs for other targets or ad hoc invocations fall outside
   that scope. A re-upload or internal check retry belongs to the same
   attempt.
2. Match the leaf and criterion in that attempt. Require a passing criterion
   and a nonempty authored check set that exactly matches the selected and
   executed passing check identities for that criterion. Use final check
   outcomes. Verify that any conditional omissions still exercise the
   acceptance claim. For a manifest or distributed run, follow the logical
   run to the correct leaf and require all applicable partitions and gates.
   A passing shard, a run-wide rollup, or a filtered partial criterion
   cannot establish completion.
3. Enforce required cleanup and native gates for the approved invocation,
   even when the criterion passes. A required cleanup failure retained from
   any retry, including required process finalization, blocks the case.
   Required native failures or inconclusive outcomes block it too. A required
   native run omitted by filtering leaves a gap. Green external CI may
   provide an observation or a gate input. Criterion checks must still
   exercise the case. Diagnostic cleanup and optional native runs keep their
   current semantics.
4. Prefer an unfiltered invocation. A reviewed filter can establish a case
   when the entire mapped criterion ran and passed, all required gates
   passed, and the only cause of an inconclusive aggregate is selection
   outside that case. An unexplained aggregate discrepancy, a failed gate
   or missing gate evidence blocks completion. This projection leaves
   Duhem’s existing run verdict unchanged. [Duhem verdict and filtering
   semantics][spec]
5. Use identity for freshness. A pass for an unchanged immutable subject
   has no blanket expiry. When a case makes a live claim, require an
   explicitly approved observation window anchored to the observation
   time and evaluated in UTC. Missing or expired observation coverage
   leaves the case pending even when the revision still matches.

A verified pass yields **Done** and uses that run’s UTC completion time.
A verified matching failure yields **Confirmed incomplete**, including a
failure of a required gate with its cause. Missing or incomplete coverage,
stale live observations and inconclusive runs yield **Awaiting verification**
with the reason and available evidence reference. An unavailable approved
plan yields **Plan unavailable**.

## Example and review cases

Illustrative case `session-revocation` in `docs/plans/account-v1.md` at a
full approval SHA in the product repo maps to criterion `revoked-session`
in that repo’s `.duhem/session/duhem.yml` at a full VD SHA. The authored
checks `issue-then-revoke` and `reject-revoked-session` exercise the real
issuer and access path. For delivered revision R on immutable deployment D
in the approved environment, the authorized Duhem attempt verifies D and
records both check IDs as selected and passing, the criterion as passing,
and the required gates as passing. Ostrom shows **Done** with the terminal
UTC timestamp and the Duhem evidence link.

| Review case | Expected result |
| --- | --- |
| Duplicate criterion ID or an unresolved import at the VD pin | Awaiting verification with the mapping gap. |
| Only `issue-then-revoke` ran, even with a green PR and passing selected totals | Awaiting verification with the missing check. |
| Both checks passed on staging D′ at the same revision, while the case tracks D | Awaiting verification with the delivery mismatch. |
| Both checks passed, but an earlier retry left a required cleanup failure | Confirmed incomplete with the failed gate. |
| A required native job was filtered out, or an applicable shard never arrived | Awaiting verification with the missing gate or partition. |
| A reviewed filter omits an unrelated criterion and every applicable gate passes | Done if that omission alone explains the aggregate inconclusive verdict. |
| A newer authorized attempt for D fails a mapped check | Confirmed incomplete with the failed check, superseding the earlier pass. |
| A newer authorized attempt for D is inconclusive | Awaiting verification with that attempt’s reason, superseding the earlier pass. |

## Review and rollout

Product lanes author stable cases and co-located VD criteria and checks.
Start with up to two Duhem Workers. They review intent against the actual
assertions and target and either run verification or specify the exact
reproducible invocation, pinned inputs and target binding. The Duhem Manager
owns verdict policy and exceptions. An approved deferral remains a deferral
in Ostrom. Case completion still requires a pass.

Brooks reviews the mapping format and read contract before build, including
the authority for delivery identity, the source of attempt ordering and
coverage, and any live windows. Use the lane inventory to choose initial
cases and record missing mappings when the inventory is available.

[ostrom]: https://github.com/onsager-ai/ostrom/blob/ce7dc36d86b749afbd971f21383b962bbf9f424c/docs/lane-health-proposal.md
[bundle]: run-bundle-contract.md
[store]: ../crates/duhem-evidence/src/store/mod.rs
[events]: ../crates/duhem-evidence/src/event.rs
[summary]: ../crates/duhem-summary/src/lib.rs
[scope]: ../crates/duhem-summary/src/claim_scope.rs
[spec]: duhem-spec.md#76-verdict
