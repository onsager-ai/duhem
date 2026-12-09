# Duhem verification for approved plan cases

An approved milestone case is **Done** when Duhem verifies its full
acceptance criterion against the delivery Ostrom tracks. This draft proposes
how the plan, delivery and verification attempt would be bound in a receipt.
The revised proposal awaits approval before implementation.

## Pin the case and required checks

The versioned `planRef` explicitly names the product repository
(`repo`), a repository-relative `docs/plans/` path, the full Git commit and
the selected case IDs. Validate the named repository against the lane's
configured scope before resolving the plan. The approval must cover that
exact plan pin and its selected cases. A revised pin needs its own approval
match.

Ostrom owns the shared versioned case table and `planRef` format.
The `plan-cases/v1` example is illustrative pending an exact approved
revision of [Ostrom's proposal][ostrom-plan]. Duhem owns the receipt and
its trust contract. The proposed Duhem coverage extension is
`criterionDigest`.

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
the token validity times. Each approved invocation specifies the immutable
GitHub repository ID, exact default branch ref, named GitHub Environment,
allowed workflow claims and explicitly allowed `event_name` values. It
also names the verification entry point, required gates and authoritative
delivery source.

The named GitHub Environment provides v1's protected source proof. Its
deployment rules allow only the exact default branch, with no tag rules
or wildcard branch patterns. As prerequisites to approving the invocation,
an independent reviewer verifies the environment's configuration and who
can change its rules and the workflow or job paths that can request OIDC
tokens. The environment claim identifies the environment. The reviewed
configuration and custody establish its protection. Duhem uses no GitHub
API credentials or fallback GitHub provenance API reads to prove ref
protection.

For a direct workflow, match `workflow_ref` to the exact allowed
repository, workflow path and ref. For a reusable workflow, also match
`job_workflow_ref` to the allowed reusable workflow's repository, path
and ref or pinned revision. The caller still has to match the allowed
invocation. Match `repository_id`, `ref` and `environment` to their
approved values on every submission and require an explicitly allowed
`event_name`. Reject fork-origin and pull request events, including
`pull_request_target` even when the base ref matches. The reviewed
workflow restricts the environment and OIDC issuance to trusted jobs on
the allowed execution paths and excludes jobs that run untrusted inputs
or code. Both submissions must authorize the same case invocation and
match the repository, workflow provenance, GitHub run ID and run attempt
recorded at start. [GitHub Actions OIDC claims][github-oidc]

The invocation names an independent deployment record or artifact source.
Read it at registration and again before terminal submission to resolve
the same immutable delivery identity. Record the source revision and,
where applicable, the environment and immutable deployment or artifact
identity. Treat caller-supplied expected delivery as a match condition.
Each reviewed invocation selects one way to bind the observations to the
registered delivery.

- Assert the same immutable deployment or artifact ID on every observation
  used as evidence, using the actual response or artifact the check observed.
- Use authoritative deploy history with known coverage of the observed
  target, including its routing or alias where applicable. Require zero
  deploy or rollback events over the full interval from Duhem registration
  through terminal receipt, and require the history to establish that the
  observed target's immutable identity matches the registered delivery.
  Coverage must include changes in which delivery serves that target.

Both methods require an immutable delivery identity match. Equal deployment
record IDs at the two boundary reads leave the observations unbound unless
the selected method succeeds. Insufficient or inconsistent evidence leaves
an explicit inconclusive gap.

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
`maxAgeSeconds` form, use the execution UTC recorded for each required
observation by the authenticated approved check in its registered attempt.
The observation must fall within the interval bounded by Duhem's service
registration UTC and service terminal-receipt UTC, inclusive. A missing or
out-of-bounds timestamp leaves an inconclusive gap. Duhem uses those service
bounds for time validation and its assigned sequence for attempt ordering.
At read time, Duhem evaluates each valid observation's age against the
approved window. A future or expired observation leaves a gap. Terminal
completion time records when verification finished, and the planning cutoff
comes from the approved plan's UTC date.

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
| Live observation UTC recorded by the authenticated approved check, freshness status and reason, applied window and expiry when known | Explain Duhem's freshness decision separately from terminal completion time. Include the relevant observation times when there are several. |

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
| An OIDC token comes from fork-origin work, has `event_name=pull_request_target` on the default ref, lacks the required environment claim, or names a different workflow. | Reject the start without allocating an attempt. |
| The terminal token authorizes the same workflow but a different GitHub run attempt. | Reject the submission without changing the registered attempt. |
| The invocation uses per-observation IDs. A mutable alias points to D at both boundary reads but serves D′ for one required response, even though D′ has the same source revision. | Awaiting verification. The immutable ID on that response differs from the registered deployment. |
| The invocation uses deploy history. Both boundary reads report D and the history shows no events, but its coverage has a gap during execution or omits alias changes for the observed endpoint. | Awaiting verification with insufficient delivery binding. D could have been replaced and restored within the uncovered interval. |
| The invocation uses deploy history that covers the entire interval and shows that D was replaced and then restored. | Awaiting verification because the selected method requires zero deploy or rollback events. |
| The criterion passes but required cleanup from a retry failed. | Confirmed incomplete with the failed gate. |
| Attempt 11 passed. Attempt 12 starts for the same scope and never submits on time. | Awaiting verification while 12 is pending and an explicit timed-out gap after the deadline. A late receipt for 12 and a re-upload for 11 both leave that gap in place. |
| The same attempt supplies two different authenticated terminal results. | Awaiting verification with an evidence conflict. |
| The approved check omits a live observation timestamp or records it before Duhem registration or after Duhem terminal receipt. | Awaiting verification with a missing or out-of-bounds observation UTC. |
| The same passing live receipt is read before and after expiry. | The receipt identity and completion time match. Duhem reports the later read as stale, and Ostrom retains each observation with its own read time. |
| A case planned for January 15 finishes with a verified pass at 00:05 UTC on January 16, within the attempt deadline. | Ostrom shows Done with the UTC completion time. The completion falls after the UTC planning cutoff. |
| The invocation configuration changes after a receipt is issued. | The receipt still identifies the exact configuration used by its attempt. |

## Before implementation

Pin the exact approved Ostrom revision for the case table and `planRef`
definition when available, and confirm the receipt read contract with Ostrom.
Obtain approval for this revised proposal before implementation. Confirm the
canonical digest inputs and encoding, and independently review the named
environment's settings and custody, workflow claims and allowed event and
job paths, deployment evidence method and deadline for each invocation.

[bundle]: run-bundle-contract.md
[store]: ../crates/duhem-evidence/src/store/mod.rs
[events]: ../crates/duhem-evidence/src/event.rs
[github-oidc]: https://docs.github.com/en/actions/reference/security/oidc
[ostrom-plan]: https://github.com/onsager-ai/ostrom/pull/1109
[scope]: ../crates/duhem-summary/src/claim_scope.rs
[spec]: duhem-spec.md#76-verdict
