# Duhem verification for approved plan cases

An approved milestone case is **Done** when Duhem verifies its full
acceptance criterion against the delivery Ostrom tracks. This draft proposes
how the plan, delivery and verification attempt would be bound in a receipt.
The contract requires architecture review and approval before implementation.

## Pin the case and required checks

The proposed typed `planRef` is `{repo, path, sha, caseIds}`. It names the
product repository, a repository-relative `docs/plans/` path, the full Git
commit and the selected case IDs. The approval must cover that exact plan pin.
A revised pin needs its own approval match.

The plan contains versioned, machine-readable case rows. The following is
an illustrative row. Naming, version representation and encoding are pending
joint review with Ostrom.

```yaml
version: plan-case/v1
id: session-revocation
criterion: Revoked sessions can no longer access the account.
estimateHours: 4
plannedDate: "2027-01-15"
verification:
  path: .duhem/session/duhem.yml
  criterionId: revoked-session
  requiredCheckIds:
    - issue-then-revoke
    - reject-revoked-session
  invocationId: account-release
# Optional for a live claim
liveWindow:
  maxAgeSeconds: 3600
```

The author maps the case to one criterion in a co-located Verification
Definition (VD). The plan pins the path, criterion ID, nonempty set of
required check IDs and reviewed invocation. At execution, the verifier
resolves the VD, imports and any manifest context from the immutable
delivered source revision and records the exact executed VD revision in
the receipt. The executed criterion must include every pinned check ID,
and any additional applicable authored checks and required gates must
pass as well. Missing pins, unresolved imports, duplicate IDs and ambiguous
mappings leave a gap.

Check IDs establish membership. An assertion can weaken while keeping the
same ID, so an independent reviewer compares changed checks, applicability
rules and required gates to the approved acceptance criterion. The review
must cover the executed revision. Any narrowing requires a Contract Delta
that records each reduction and cites the owner's explicit approval for it
before that reduction can be accepted. If a change requires updating the
pinned IDs or criterion, approve the revised plan pin. A VD fix that
preserves the plan and acceptance coverage requires independent review
without renewed owner approval.

## Authorize the invocation and bind the delivery

The proposed trust boundary admits a protected CI workflow or registered
verifier identity. At start and terminal submission, Duhem validates an
authenticated invocation credential against the authorized project,
workflow or registered verifier, and source ref. The reviewed invocation
identifies the allowed execution source, verification entry point,
delivery environment and required gates. Workflow and credential custody
must keep the protected identity out of untrusted jobs. Credential
issuance, identity registration and transport are subject to architecture
review. The credential and API are proposed.

Before registration, the verifier reads an independently authoritative
deployment record or artifact source and resolves the immutable subject.
It binds that identity to what the invocation actually exercises, with
evidence covering execution even if a deployment changes during the run.
A deployed case includes the environment and immutable deployment or
artifact identity alongside the source revision. Caller-provided expected
delivery is used only to match the verified identity. A mutable endpoint
or a Git SHA alone cannot establish which deployment was exercised.
Missing or inconsistent binding leaves verification inconclusive.

## Register attempts before execution

- At authenticated start, Duhem validates the case against its approved
  plan pin and the invocation against the case mapping. It records the
  case, invocation and verified delivery and atomically allocates a
  monotonically increasing sequence within that scope. Registration must
  succeed before execution.
  Retrying registration with the same invocation attempt identity and
  inputs returns the same record and sequence. A deliberate rerun gets a
  new identity and sequence. Internal check retries stay in the same attempt.
- Duhem binds terminal evidence to the registered identity and scope.
  Identical resubmissions are idempotent. Duhem rejects conflicting
  registration inputs. Conflicting authenticated terminal evidence
  invalidates the receipt for that attempt and exposes an explicit gap
  without replacing the recorded evidence. A submission from an
  unauthorized identity cannot change the attempt.
- Duhem uses the highest applicable sequence, independent of runner clocks,
  the VD revision of an older attempt, and terminal ingest order. An attempt
  for another delivery or invocation is outside the scope. Evidence that the
  registered attempt exercised a different target leaves a gap on that
  attempt. An earlier pass cannot replace a newer failure or gap.
- Duhem sets a bounded deadline at registration. Until the deadline, an
  attempt without terminal evidence is pending. At the deadline it becomes
  an explicit timed-out gap. Duhem rejects terminal evidence submitted
  after an attempt times out and retains the timeout. A new authorized
  attempt can establish a new result.

## Determine eligibility

The first version uses the reviewed invocation without selection filters.
Duhem requires a passing mapped criterion, every applicable authored check
passing at its final outcome, and every applicable required gate passing.
For manifest or distributed execution, verify the mapped leaf and all
applicable partitions and gates under the logical run. A passing shard
or an aggregate alone leaves coverage unproven. An unexplained
discrepancy in the run's verdict leaves a gap.

Review conditional checks when authoring the VD. Pinned acceptance checks
must always run. A conditional supplemental check can be omitted only
when a reviewed deterministic condition and its recorded inputs establish
that it is inapplicable. Unknown applicability, unexpected skips and
missing outcomes leave a gap. Required cleanup failures retained across
retries and required native gate failures block completion. Missing or
inconclusive required gates leave a gap. Diagnostic cleanup and optional
native runs follow the existing verdict semantics. [Duhem verdict and
filtering semantics][spec]

Freshness follows matching delivery identity. A case making a live claim
may set a `liveWindow` in its approved row. For the proposed
`maxAgeSeconds` form, each observation needed for the live claim must have a
verified UTC timestamp at or before the UTC evaluation time and an age
within the window. Missing, future or expired observations leave a gap.
Observation age uses the time the subject was observed. Completion time
is used separately when Ostrom reports when verification finished.

## Read the receipt

The proposed `plan-case-receipt/v1` lookup matches the exact plan case,
verification mapping and expected delivery. It requires a per-project
`receipt:read` grant and fails closed if authorization, the lookup or the
match cannot be verified. The read returns metadata and an opaque evidence
reference when available. Evidence stays in Duhem under its own access
control. The receipt carries no evidence payloads.

| Content | Meaning |
| --- | --- |
| Contract version, plan repo/path/SHA/case ID and verification path/criterion ID/invocation ID | Match the approved case and reviewed invocation. |
| Executed VD repository and immutable revision, delivered source revision and applicable deployment or artifact ID and environment | Identify the actual verification inputs and subject. |
| Attempt identity and sequence, logical and applicable leaf run IDs, verifier and tool provenance, terminal completion time in UTC when available | Identify the authoritative attempt and when it finished. |
| Criterion verdict, pinned and applicable check IDs with final outcomes, and applicable required gates | Explain eligibility and report absent, skipped or failed outcomes. |
| Case result and reason, relevant UTC observation times and optional evidence reference | Return `pass`, `fail`, `inconclusive` or `missing`, with an explicit reason for gaps such as pending or timed out. |

The existing [bundle contract][bundle] and [run records][store] provide run
and source coordinates, terminal timestamps and optional CI context.
[Criterion and check events][events] and [claim scope][scope] describe
recorded verdicts and coverage. Those fields can describe an execution.
The proposed authority checks, delivery binding and start registration are
needed to establish which executions qualify and which attempt is current.
Older evidence with insufficient provenance or coverage stays unverified.

Ostrom shows **Done** with the verified pass's UTC completion time and
**Confirmed incomplete** for a verified matching failure. Missing,
inconclusive or stale results, including a failed or unauthorized read,
show **Awaiting verification** with the available reason. An unavailable
approved plan shows **Plan unavailable**.

## Review examples

For the example case, `issue-then-revoke` and `reject-revoked-session`
exercise the real issuer and access path on deployment D. The registered
attempt yields **Done** when both pinned checks, every other applicable
check, the criterion and required gates pass, with fresh live observations
when the case requires them.

| Review case | Expected result |
| --- | --- |
| The delivered VD drops `reject-revoked-session` and everything remaining passes. | Awaiting verification with the missing pinned ID. |
| The delivered VD keeps the ID but weakens the assertion. | The ID check alone passes. Independent review requires a Contract Delta and explicit approval for the narrowing before the change can qualify. |
| The CI credential is for the wrong ref, or an otherwise authorized attempt registered for D exercised staging D′ at the same revision. | Reject the wrong-ref start. For the registered attempt, surface a delivery mismatch and withhold a passing receipt. |
| The criterion passes but required cleanup from a retry failed. | Confirmed incomplete with the failed gate. |
| Attempt 11 passed. Attempt 12 starts for the same scope and never submits on time. | Awaiting verification while 12 is pending and an explicit timed-out gap after the deadline. A late receipt for 12 and a re-upload for 11 both leave that gap in place. |
| The same attempt supplies two different authenticated terminal results. | Awaiting verification with an evidence conflict. |

## Before implementation

Confirm the case row and `planRef` with Ostrom. Architecture review and
approval must cover the protected workflow or verifier identity, credential
scope and custody, authoritative target source and execution binding,
attempt deadline and receipt contract before implementation can start.

[bundle]: run-bundle-contract.md
[store]: ../crates/duhem-evidence/src/store/mod.rs
[events]: ../crates/duhem-evidence/src/event.rs
[scope]: ../crates/duhem-summary/src/claim_scope.rs
[spec]: duhem-spec.md#76-verdict
