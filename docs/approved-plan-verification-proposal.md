# Duhem verification for approved plan cases

An approved milestone case is **Done** when Duhem verifies its full
acceptance criterion against the delivery Ostrom tracks. This draft proposes
how the plan, delivery and verification attempt would be bound in a receipt.
The contract requires architecture review and approval before implementation.

## Pin the case and required checks

The versioned `planRef` explicitly names the product repository
(`repo`), a repository-relative `docs/plans/` path, the full Git commit and
the selected case IDs. Validate the named repository against the lane's
configured scope before resolving the plan. The approval must cover that
exact plan pin and its selected cases. A revised pin needs its own approval
match.

Ostrom's documentation will define the shared versioned case table and
`planRef` format. Duhem will link to the approved immutable revision
once it is available. Duhem defines the receipt and what it attests.
This example is illustrative. The table version appears once in the
header. The proposed Duhem coverage extension is `criterionDigest`.

```yaml
version: plan-cases/v1
cases:
  - id: session-revocation
    criterion: Revoked sessions can no longer access the account.
    estimateHours: 4
    plannedDate: "2027-01-15"
    verification:
      path: .duhem/session/duhem.yml
      criterionId: revoked-session
      criterionDigest: "v1:<example digest>"
      requiredCheckIds:
        - issue-then-revoke
        - reject-revoked-session
      invocationId: account-release
    # Optional for a live claim
    liveWindow:
      maxAgeSeconds: 3600
```

`plannedDate` is a UTC calendar date in `YYYY-MM-DD` form. The planning
cutoff is the end of that UTC day, with the next day's 00:00 UTC as the
exclusive boundary. The cutoff affects the plan schedule. The attempt
deadline and Duhem verdict follow the verification rules below.

The author maps the case to one criterion in a co-located Verification
Definition (VD). The plan pins the path, the ID of the criterion to
execute (`verification.criterionId`), approval baseline
(`criterionDigest`), reviewed invocation and a nonempty minimum set of
check IDs (`requiredCheckIds`). At execution, the verifier resolves the
VD, imports and any manifest context from the immutable delivered source
revision and records the exact executed VD revision in the receipt. The
executed criterion must include every pinned check ID, and any additional
applicable authored checks and required gates must pass as well. Missing
pins, unresolved imports, duplicate IDs and ambiguous mappings leave a gap.

The approval baseline is a versioned digest of a canonical representation
of the resolved criterion, the pinned checks' behavior including all
transitively used imports, and eligibility conditions that affect the
claim, including applicability and required gates from the resolved
invocation and manifest. Edits outside that scope leave the digest
unchanged. Duhem computes the digest of the executed behavior by the
same rules and records it alongside the executed VD revision.

Check IDs establish membership. Independent, immutable review evidence is
keyed by the approved case pin (including case ID) and exact executed
digest. The lane author cannot approve their own coverage. When the
executed digest differs from the baseline, the result is inconclusive until
accepted independent review evidence for that pair establishes preserved
coverage or cites explicit owner approval for the narrowing. A Contract
Delta records each reduction and its approval. A change to the approved
criterion or required IDs needs a revised approved plan pin. The executed
criterion must still contain every ID in the applicable pin.

## Authorize the invocation and bind the delivery

The proposed v1 accepts only GitHub Actions OpenID Connect (OIDC) tokens
for start and terminal submission. Duhem validates the GitHub Actions
issuer, the Duhem audience, the signature against the issuer's keys and
the token validity times. The reviewed case invocation defines the allowed
GitHub repository identity, including its stable repository ID, exact
workflow file and protected default ref, allowed trigger context and
environment when configured. It also names the verification entry point,
required gates and authoritative delivery source.

For a direct workflow, match `workflow_ref` to the exact allowed
repository, workflow path and ref. For a reusable workflow, also match
`job_workflow_ref` to the allowed reusable workflow's repository, path
and ref or pinned revision. The caller still has to match the allowed
invocation. Match the run's `ref` to the allowed default ref and verify
that the ref is protected and the token comes from the authorized job
context. Use verified GitHub provenance
where the token alone cannot establish a required property. A branch
name or caller-supplied workflow or job label provides no authority.
Reject fork-origin runs, including base-repository triggers of fork
work, unprotected refs, wrong workflows and jobs whose provenance cannot
be established. Restrict OIDC issuance to trusted jobs in the allowed
workflow. Both submissions must authorize the same case invocation and
match the repository, workflow provenance, GitHub run ID and run attempt
recorded at start. [GitHub Actions OIDC claims][github-oidc]

The invocation names an independent deployment record or artifact source.
Read it at registration and again before terminal submission to resolve
the same immutable delivery identity. Record the source revision and,
where applicable, the environment and immutable deployment or artifact
identity. Treat caller-supplied expected delivery as a match condition.
Tie what the run actually observes to that subject, using an immutable
endpoint or artifact identity where available. For a mutable endpoint,
evidence must establish which delivery served the observations and rule
out a switch affecting them, including a change followed by a rollback
or an alias serving another target. Equal endpoint names or equal
deployment records at the two reads cannot establish that on their own.
Insufficient or inconsistent binding leaves an explicit inconclusive gap.

## Register attempts before execution

- At authenticated start, Duhem validates the case against its approved
  plan pin and the invocation against the case mapping. It records the
  case, invocation, immutable invocation configuration and verified
  delivery and atomically allocates a
  monotonically increasing sequence within that scope. Registration must
  succeed before execution.
  Retrying registration with the same invocation attempt identity and
  inputs returns the same record and sequence. A deliberate rerun gets a
  new identity and sequence. Internal check retries stay in the same attempt.
- Duhem binds terminal evidence to the registered identity and scope.
  Identical resubmissions are idempotent. Duhem rejects conflicting
  registration inputs. Conflicting authenticated terminal evidence
  makes the result inconclusive and preserves the attempt identity and
  recorded evidence. A submission from an
  unauthorized identity cannot change the attempt.
- Duhem uses the highest applicable sequence, independent of runner clocks,
  the VD revision of an older attempt, and terminal ingest order. An attempt
  for another delivery or invocation is outside the scope. Evidence that the
  registered attempt exercised a different target leaves a gap on that
  attempt. An earlier pass cannot replace a newer failure or gap.
- The reviewed invocation sets the time bound. Duhem records the resulting
  deadline at registration. Until the deadline, an attempt without
  terminal evidence is pending. At the deadline it becomes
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
`maxAgeSeconds` form, each observation needed for the live claim must have an
independently attested UTC time at or before the UTC evaluation time and
an age within the window. The attestation binds the observation time to
the observed delivery. Missing, future or expired observations leave a
gap. Duhem makes the freshness decision at read time. Completion time
records when verification finished.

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
| Immutable invocation configuration or an immutable reference resolving to it | Identify the exact configuration used by the attempt, even without an evidence link. |
| Executed VD repository and immutable revision, executed criterion digest, delivered source revision and applicable deployment or artifact ID and environment | Identify the actual verification inputs and subject. |
| Immutable receipt identity for the registered attempt, attempt sequence, logical and applicable leaf run IDs, verifier and tool provenance, terminal completion time in UTC when available | Identify the authoritative attempt and when it finished. |
| Criterion verdict, pinned and applicable check IDs with final outcomes, and applicable required gates | Explain eligibility and report absent, skipped or failed outcomes. |
| Case result and reason, and optional evidence reference | Return `pass`, `fail`, `inconclusive` or `missing`, with an explicit reason for gaps such as pending or timed out. |
| Live observation UTC, freshness status and reason, applied window and expiry when known | Explain Duhem's freshness decision separately from terminal completion time. Include the relevant observation times when there are several. |

The receipt identity is assigned once at registration and binds the
approved case pin, verification mapping, immutable invocation
configuration, immutable delivery and attempt sequence. It stays valid
without an evidence link. If no attempt exists,
a missing result carries the lookup scope without an attempt identity.
Terminal evidence, once accepted, is immutable. The read can change from
pending to terminal, expose a later evidence conflict or change its
freshness status as time passes.

Ostrom matches the returned plan, case, invocation and delivery to its
records. It uses Duhem's selected attempt and eligibility decision. For
audit, Ostrom stores the receipt identity and scope alongside the
verdict, freshness and reasons it observed and the UTC time of the read.
This captures an immutable observation in Ostrom without copying the
receipt or requiring a separate versioned result identity in v1. The
receipt identity alone identifies the attempt. Re-reading it can yield a
different view.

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
| The delivered VD retains every pinned ID, but its digest differs and no review covers the approved case pin and exact executed digest. | Awaiting verification with an unmatched criterion digest, even if every check passed. |
| The delivered VD keeps the ID but weakens the assertion. | The ID check alone passes. Independent review requires a Contract Delta and explicit approval for the narrowing before the change can qualify. |
| An OIDC token comes from fork-origin work or an unprotected ref, or names a different workflow on the default ref. | Reject the start without allocating an attempt. |
| The terminal token authorizes the same workflow but a different GitHub run attempt. | Reject the submission without changing the registered attempt. |
| An authorized attempt registered for D exercised staging D′ at the same revision, or the same endpoint resolved to D before and after execution but may have served D′ in between. | Awaiting verification with a delivery mismatch or insufficient binding. |
| The criterion passes but required cleanup from a retry failed. | Confirmed incomplete with the failed gate. |
| Attempt 11 passed. Attempt 12 starts for the same scope and never submits on time. | Awaiting verification while 12 is pending and an explicit timed-out gap after the deadline. A late receipt for 12 and a re-upload for 11 both leave that gap in place. |
| The same attempt supplies two different authenticated terminal results. | Awaiting verification with an evidence conflict. |
| The same passing live receipt is read before and after expiry. | The receipt identity and completion time match. Duhem reports the later read as stale, and Ostrom retains each observation with its own read time. |
| A case planned for January 15 finishes with a verified pass at 00:05 UTC on January 16, within the attempt deadline. | Ostrom shows Done with the UTC completion time. The completion falls after the UTC planning cutoff. |
| The invocation configuration changes after a receipt is issued. | The receipt still identifies the exact configuration used by its attempt. |

## Before implementation

Link the shared case table and `planRef` definition when the approved
revision is available, and confirm the receipt read contract with Ostrom.
The OIDC security model remains pending architecture review and approval,
including how to verify allowed trigger and job provenance, protect token
issuance and match the exact workflow in both submission phases. Also
confirm the canonical digest inputs and encoding, authoritative target
source and execution binding, invocation deadline and receipt contract
before implementation starts.

[bundle]: run-bundle-contract.md
[store]: ../crates/duhem-evidence/src/store/mod.rs
[events]: ../crates/duhem-evidence/src/event.rs
[github-oidc]: https://docs.github.com/en/actions/reference/security/oidc
[scope]: ../crates/duhem-summary/src/claim_scope.rs
[spec]: duhem-spec.md#76-verdict
