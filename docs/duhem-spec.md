# Duhem — Product Specification

> **Status**: Draft v0.3
> **Last updated**: 2026-06-29

-----

## 1. Why Duhem

Pierre Duhem argued that no scientific hypothesis can be tested in isolation. When an experiment fails, you cannot determine from the failure alone whether the hypothesis was wrong or one of the unstated auxiliary assumptions was. The entire web of theory, apparatus, and assumption is what gets tested — never a single proposition by itself. W.V.O. Quine generalized this: any belief can be held true if we are willing to make adjustments elsewhere in the web.

AI product delivery is the engineering instance of the Duhem-Quine thesis.

When an AI agent ships a feature, what gets delivered is not just code. It is code × prompt × tool configuration × data state × runtime environment × upstream service contracts. When something behaves wrongly in production, no single element is the unique cause; the web as a whole produced the behavior.

This means **verification of AI delivery cannot be reduced to component testing**. It must be holistic — exercising the actual behavior the user will experience, against the commitments the team has made, in an environment that includes all the auxiliary elements the system actually depends on.

We named the platform Duhem because that thesis is the foundation of what we do.

## 2. Vision

Software is delivered to people who must trust the claim that it works. The guiding principle behind everything we make, therefore, is and must remain, **the truth-of-claim**.

When AI says “done,” users live with the result. Trust is precious — once broken, hard to rebuild. Every AI delivery shipped without true verification is trust being spent. When trust runs out, the AI-driven development paradigm collapses.

Duhem exists to honor truth so users can trust AI delivery.

## 3. Problem

AI coding agents have made shipping faster, but verification has not kept up — and the existing verification stack was never built for AI-paced delivery in the first place.

The dominant pattern today: AI generates code, claims “done,” opens a PR. Human reviews the code (not the behavior), runs unit tests (not end-to-end), merges, ships. Days later, a user reports the feature does not actually work. The team realizes no one verified the behavior against the intent before shipping.

Three structural failures are at play:

**Component testing assumes isolatable units.** Unit tests pass, integration tests pass, the feature is broken anyway. The AI-delivered web is not decomposable into independent units that, individually verified, imply system correctness. Auxiliary assumptions about prompts, context, tool wiring, and runtime state are exactly what unit tests don’t cover.

**AI claims completion based on syntactic plausibility, not behavioral correctness.** “Done” means “code looks right,” not “system does the thing.” The AI cannot tell you whether the prompt template it relied on is misaligned with the data shape it will encounter. Only the running web can.

**Trust in AI delivery cannot be built by the AI itself.** The verifier of AI claims must be structurally independent of the AI doing the claiming. Otherwise the verdict is circular.

The cost is real: users lose trust, engineers spend hours manually verifying AI work, AI-driven workflows stall at the merge gate, and the promise of AI-accelerated delivery is undermined by the absence of a matching verification capability.

## 4. Solution Overview

Duhem is a **holistic verification platform** that sits between AI coding agents and production. For every feature an AI delivers, Duhem:

1. Captures the human’s intent as **acceptance criteria** — natural-language commitments about what “done” means.
1. Translates criteria into **executable checks** — structured verification units written in YAML, exercising the full delivery web.
1. Executes checks against a real environment, observing the system’s actual behavior end-to-end.
1. Produces a **mechanical verdict** (pass / fail / inconclusive) backed by **evidence** that humans can audit.
1. Gates merge/deploy on the verdict — AI cannot self-attest its way past verification.

Duhem is opinionated about three things:

**Verification is holistic.** A check exercises code + prompts + tool wiring + data + runtime together. We do not pretend the web decomposes into independent units. Failure attribution is post-hoc — the verdict is on the whole, and evidence supports human investigation.

**Verification judgment is mechanical.** AI may help author criteria and checks; humans review them; but the final judgment is produced by deterministic execution of structured assertions, not by an AI grading itself.

**Criteria are stable; checks are derivative.** The human commitment about what “done” means is the durable artifact. Checks are how we verify that commitment. When implementation drifts, criteria do not. When criteria change, that’s a real change to the contract.

## 5. Positioning

### What Duhem is

- **The verification runner your AI coding agent doesn’t have.** Duhem is one entry point that runs every verification layer, gates on all of them, aggregates their statistics, and indexes their evidence.
- Holistic, spec-driven, mechanical-judgment, evidence-grounded verification of AI delivery.
- Open source (Apache-2.0) with a free CLI and a free hosted tier. The engine — schema, CLI, runtime, judge, dashboard — ships open; the hosted cloud is the commercial layer (see Section 11.3).

### What Duhem is not

- **Not a test framework.** Duhem runs and reads a project’s native tests but does not replace its test frameworks. Its own checks are authored by AI under human review against whole-system behavior, not against decomposed units.
- **Not a code review tool.** Code review evaluates source. Duhem evaluates behavior of the delivery web.
- **Not a QA replacement service.** Services like QA Wolf provide test-writing labor. Duhem provides verification infrastructure.
- **Not an AI judge.** Duhem never asks an LLM “did this pass?” The verdict is mechanical. Optional score steps can record rubric-based evidence alongside it.

### How Duhem differs from adjacent products

|Product             |Their angle                          |Duhem’s angle                                                    |
|--------------------|-------------------------------------|-----------------------------------------------------------------|
|Qodo                |AI-assisted code review              |Spec-driven holistic behavioral verification                     |
|Antithesis          |Deterministic simulation finding bugs|Spec-driven assertion of intended behavior across the web        |
|QA Wolf             |Managed test-writing service         |Self-serve verification platform                                 |
|Octomind            |AI generates E2E tests               |AI generates checks; humans own criteria; checks exercise the web|
|Mabl / TestRigor    |UI test automation                   |Full-stack verification (UI + API + events + DB)                 |
|GitHub Actions      |CI orchestration                     |Verification semantics on top of CI primitives                   |
|Unit test frameworks|Component-level isolation            |Holistic web exercise                                            |

## 6. Ideal Customer Profile

**Initial wedge**: SaaS web applications with both backend and frontend, where engineering teams use AI coding agents heavily.

**Indicators of fit**:

- Team uses Cursor, Claude Code, Devin, or similar AI coding agents for ≥30% of development.
- Team ships to production at least weekly.
- Stack includes a web frontend (React/Vue/Svelte) and an HTTP backend.
- At least one painful incident in the last six months where an AI-delivered feature reached production broken.
- Engineering leadership has explicitly raised “AI delivery quality” as a concern.
- The team has experienced the “all unit tests pass, feature is broken anyway” pattern with AI-delivered work.

**Indicators of poor fit (initial)**:

- Pure-backend services with no UI surface (Duhem will support these eventually, but UI is part of the wedge).
- Heavily regulated industries requiring formal-verification-grade rigor (Duhem is holistic behavioral verification, not formal methods).
- Teams not yet using AI coding agents (Duhem’s value proposition is conditional on AI in the loop).

## 7. Core Concepts

### 7.1 Verification

A complete verification cycle for an artifact (a feature, a PR, a deploy candidate). One verification consists of one or more criteria, each backed by one or more checks. The verification exercises the artifact in a real environment containing the actual auxiliary elements the system depends on.

### 7.2 Criterion

A human-authored, free-form, natural-language statement of what “done” means for a feature.

Criteria express intent, not procedure. They are the **commitment** the team makes about the feature. They are stable across implementation changes — when implementation drifts, criteria do not.

Authoring rule: a criterion should be a single coherent commitment, in 1–3 sentences, that a non-technical stakeholder can read and validate.

Example criterion (for a “create workspace” feature):

> A user can create a workspace from the dashboard. The new workspace becomes immediately visible in their workspace list, and the user is navigated to the workspace’s home page. No errors are shown.

A feature typically has 2–6 criteria.

### 7.3 Check

A structured, executable verification unit derived from a criterion. Multiple checks may collectively verify a single criterion.

A check is a sequence of `steps` (actions to perform on the system) followed by `assertions` (mechanical predicates over what the steps observed).

Each check produces one verdict: `pass`, `fail`, or `inconclusive`.

Authoring rule: checks are authored by AI from criteria, then reviewed once by a human. After review, checks are frozen — they are not re-authored on every run.

Crucially: a single check may exercise multiple components together (UI click → API call observation → DB query → event arrival). This is intentional. The check is verifying a slice of the delivery web, not a single component.

### 7.4 Assertion

A mechanical predicate evaluated against observable system state. The atomic unit of judgment.

Assertions are pure boolean predicates over named values produced by steps. They never invoke an LLM. They are evaluated by Duhem’s deterministic judge.

### 7.5 Step

A single action Duhem performs on the system under test, or an observation it captures. Steps are typed by the action they invoke (`uses:` field), e.g., `ui/click`, `api/observe`, `db/query`, `event/wait`.

Steps may carry an optional human-facing `description:` explaining why
the action is present. Reports label a step by `description`, then its
reference `id`, then `<uses> #<index>`; engine diagnostics remain keyed
to `id` so they point at a stable YAML token. Steps may produce named
outputs that subsequent steps and assertions reference.

Steps also accept a closed `if:` condition. `success` is the default and
runs only while no earlier step in the same check has failed; `always`
runs regardless (for teardown); `failure` runs only after an earlier
failure (for diagnostics). A step failure means `Error`, `Timeout`, or a
failed implicit judgment. An authored `satisfied` output is only an
observation until judgment promotes it: binding that output for manual
composition suppresses the implicit judgment and therefore does not gate.
The state is scoped to one check, so a failed check never gates a sibling
check. `setup:` uses the same vocabulary and scopes state to its own
sequence.

### 7.6 Verdict

The aggregated outcome of a verification run.

Duhem keeps three layers distinct:

| Layer | Question | Values |
| --- | --- | --- |
| Execution | Did the step run? | `ok` · `error` · `timeout` · `skipped` |
| Observation | What did it see? | Arbitrary outputs; `satisfied` is one boolean among them |
| Judgment | What do we conclude? | `pass` · `fail` · `inconclusive` |

`satisfied` is not a verdict. An author may combine a false observation
with another true observation in a passing disjunction. The two coincide
only when an unbound judging output is promoted into an implicit
assertion.

- **Per-check verdict**: produced by deterministic evaluation of the check’s assertions against observed state. A check’s judged claims are the union of its explicit `assertions:` and the *implicit* assertions contributed by its judging steps (§10.3.2). Every evaluated assertion carries the same three-state `VerdictState` as the final verdict. An assertion that is not evaluated because one of its operands comes from a step skipped by an outcome gate (`success`, `failure`, `always`) is omitted; absence is not a fourth state. An operand from a step skipped by a *value-based* `if:` is not omitted: see the unresolvable-condition and gated-output rules below. A step that terminates in `error` or `timeout` contributes an `inconclusive` judgment naming that step, whether or not its action judges, except for `llm/score`. A score step contributes no assertion, cannot change any verdict or exit code, and its outcome cannot block or enable later steps. Execution failure of an actuator is an observability gap, not an absence: the steps it was meant to enable never ran, so the check's claims were never exercised. A check whose step sequence aborted therefore cannot aggregate to `pass`. Gated-out steps (`if:` did not match) and cleanup steps (`if: always` after a failure) are exempt — they contribute nothing, as above. An environment failure likewise contributes an `inconclusive` judgment for every non-exempt step, not only judging ones: when the environment never came up, no step observed anything. Aggregation applies fail → inconclusive → pass precedence directly, and an empty assertion set becomes `inconclusive:empty_aggregation`. A check with only implicit judgment and no explicit `assertions:` is judged exactly as if each judging step’s `satisfied == true` had been written out. This is a spelling convenience, not a semantic change — the judge still evaluates structured boolean claims, with no LLM in the verdict.
- **Conditional claim-set legibility:** absence is not a fourth state; gated steps still contribute nothing. A check records its non-zero count of **judging** steps gated by **value-based** conditions (static gates, upstream blocking, and lifecycle steps never count), and the run report, default/pretty reporters, and agent failure envelope expose that smaller claim set even when the verdict is `pass`. Value-based gating records the authored condition and the operand values actually evaluated in `StepOutcome::Skipped`; upstream failure blocking carries no condition evaluation. These optional fields are omitted, never null. A check with no value-gated judging steps gains no new output, and older traces render unchanged. This clarifies legibility only: verdict aggregation remains the same deterministic, LLM-free evaluation.
- **Unresolvable conditions and gated outputs (value-based `if:` on check steps, #440):** a check-step condition that cannot be evaluated (an operand absent at run time) is never treated as `false` or `true`. The step records `error` with detail naming the step and the unresolvable reference, so the check is `inconclusive:missing_observation` through the ordinary execution-failure rule above; the run continues and other checks and criteria record their own verdicts. A later step `if:` or an `assertions:` entry that reads `$steps.<gated>.outputs.*` of a step gated by a value-based condition is likewise evaluated and finds no observation, so it is `inconclusive:missing_observation` rather than a silent pass or omission. Lifecycle steps keep their own rule (§10.3.3): the step fails and dependents are inconclusive. No new inconclusive cause is introduced.
- **Per-criterion verdict**: aggregated from its checks (any check `fail` → criterion `fail`; any `inconclusive` and no `fail` → criterion `inconclusive`; all `pass` → criterion `pass`).
- **Filtered runs:** `--filter` excludes checks from execution, leaving criteria with no selected checks to aggregate an empty set as `inconclusive:empty_aggregation`. That inconclusive criterion makes the top-level run verdict inconclusive even when every selected check passes; a filtered run therefore never reports a top-level `pass` when any criterion is excluded. This cause token is intentional and unchanged. To gate the selected work, use `--reporter json` and inspect `claim_scope.checks.selected` alongside `claim_scope.checks.executed` and the check totals (`totals.total`, `totals.passed`, `totals.failed`, `totals.inconclusive`). Require a non-zero selected count, all selected checks recorded, and `passed == total == selected` with zero failed or inconclusive checks; for a manifest, apply this to each selected leaf in `runs[]` and use `selection` to confirm leaf coverage. The JSON run verdict remains inconclusive for omitted criteria.
- **Per-run body verdict**: aggregated from all criteria, same rules. The effective run verdict applies the required-cleanup gate after the body: any retained required flow `cleanup:` failure (§10.3.5) makes the run `fail`; otherwise the effective verdict is the body verdict. A required native run that does not pass likewise blocks the effective gate: its `fail` or `inconclusive` outcome is aggregated with the body verdict under the same rules (any `fail` → `fail`; otherwise any `inconclusive` → `inconclusive`). As with required flow cleanup, native outcomes do not change `body_verdict`; `CheckFinished` and `CriterionFinished` remain body judgments. Native runs with `required: false` are diagnostic and do not affect the gate. Native results can never satisfy a criterion and cannot be referenced from check assertions or expressions. The run outcome, persisted `RunFinished.verdict`, CLI exit status, reporters, and dashboard run state use the effective verdict. When the gate changes the run verdict, optional `body_verdict` preserves the body verdict on `RunOutcome`, persisted `RunFinished`, and `RunSummary`; it is omitted when the body and effective verdict match.

The three-state model is non-negotiable. `inconclusive` exists because real systems have flakes, environment failures, and observability gaps. Forcing flaky outcomes into `pass` corrupts trust; forcing them into `fail` blocks delivery without cause. `inconclusive` triggers escalation to human review without false signals. An assertion operand type mismatch instead gates as `fail` (#259): applying an operator to an incompatible value is a determinate authoring defect, not a retryable observability gap. For example, matching a string pattern against a present JSON `null` fails with `type_mismatch(null, str)`, while an absent nested field is `inconclusive:missing_observation` with `missing_field(path)` evidence. Changing a producer from explicit null to an omitted key can therefore change the verdict without changing the VD.

A `fail` verdict on a holistic check tells you the web is broken. It does not tell you which strand is wrong. That attribution is the human’s job, supported by evidence — exactly as Duhem-Quine predicts.

### 7.7 Evidence

The structured trace produced during a verification run. Append-only. Never edited.

Evidence includes: each authored step and whether it ran, each executed
step’s inputs and outputs, each assertion’s predicate and evaluated
result, screenshots/DOM snapshots/HAR files where applicable, video
recordings (UI runs), and timing data. A gated step is recorded as
`skipped` with the gate reason; it is never silently omitted.

Browser capture is a retained session, not only a final failure frame. For every executed step while a browser page exists, the runner makes one best-effort post-step screenshot. `duhem run --capture on-failure` records those frames temporarily and retains the complete storyboard only when the check is non-passing; `always` retains it for every browser check; `off` retains none. Captures are bounded, and identical PNG bytes converge on one content address. A screenshot failure or timeout is recorded as unavailable, warns, and never changes the verdict. Page-free steps honestly state that no browser frame exists.

Retained browser checks also carry a versioned `capture/session-evidence` document. Its single monotonic millisecond clock aligns step boundaries, `capture/step-screenshot` frames, optional `capture/video`, real request/response/body network timing, and recorded browser performance facts. Performance facts include supported navigation/resource timing, web-vital observations, and long tasks; an unsupported or unobserved metric remains unknown. Replay applies no score and no threshold. The dashboard's Replay view seeks and filters this recorded evidence for investigation only. Runs predating the document continue to render their timeline and ordinary artifacts without reinterpretation.

The existing final screenshot, DOM snapshot, and HAR remain available for compatibility and failure diagnosis (`capture/screenshot` / `capture/dom` / `capture/network`). HAR timing is real when session timing was recorded; unknown byte counts remain honest sentinels. Sensitive request/response headers (`authorization`, `cookie`, `set-cookie`, …) are redacted, and a request body is redacted when its request carried a sensitive header (the auth-flow heuristic). Response bodies and DOM snapshots are captured verbatim except for registered secret values, which are masked at the evidence boundary wherever they appear. Masking is exact-substring, so the repair signal survives — a body is never dropped or truncated, only the credential within it is replaced. A failing `ui/assert-element` also records where it looked as `capture/target-rect`; optional video recording is enabled with `--capture-video` and retained under the same policy.

The `capture/` output-name prefix is reserved for runner-emitted evidence — an authored output under it is rejected at validate time and no action produces it. Captures are never bound as `$steps.*.outputs.*`; screenshots, video, network timing, and performance observations exist for humans and agents to investigate, never as judge input.

Evidence is the artifact humans audit when a verdict needs to be questioned. Duhem’s commitment: every verdict can be traced back to evidence sufficient for a human to reason about which part of the web caused the failure.

### 7.8 Artifact

The thing being verified. Typically a Git ref (commit, PR, deploy candidate). The verification run is parameterized over an artifact and an environment.

### 7.9 Run

One execution of a verification against an artifact. Runs are idempotent given a frozen check spec and a stable environment, but Duhem records run history because environments do drift — and environment drift is part of the web Duhem-Quine talks about.

A run's runtime-owned lifecycle is independent of its judge-owned verdict. Lifecycle is `running`, `finished`, `aborted`, or `orphaned`: the runtime emits a heartbeat every 10 seconds, writes a terminal marker on normal completion or a trapped termination signal, and readers classify an unterminated run as `orphaned` after 30 seconds without a heartbeat. `orphaned` is read-time policy, not a stored fact. A run may be `finished` without a verdict — notably the suite container that records shared environment provisioning but has no criteria to judge. Viewer connection state is neither lifecycle nor evidence; it remains local to each live SSE client.

`duhem run` selects its evidence store in this order: the inherited parent
store (`DUHEM_PARENT_RUN_ID` and `DUHEM_PARENT_DB_PATH`), an explicit `--db`,
then the project default under the Duhem state directory (`DUHEM_HOME`
honored). A nested run inherits its parent's append-only
store so its `parent_run_id` and `origin: invocation` resolve in the same
verification act, as established by #358. If an explicit `--db` differs from
that inherited path, the CLI warns and continues in the parent store.

### 7.10 Native run

A *native run* is the project's own verification (a test framework, an end-to-end runner or a static tool) executed by Duhem under `native:`. It is the project's own evidence, not independent verification: it can block the run gate and can be linked for navigation, but it is never a check and never satisfies a criterion. The name describes where the evidence comes from, not a policy, so it stays accurate if a later spec changes the native role.

## 8. The Holistic Verification Principle

This section explains a foundational design choice that follows from Duhem-Quine and that distinguishes Duhem from component-testing tools.

### What “holistic” means in practice

A Duhem check, by default, exercises the actual user-visible behavior end-to-end. It does not stub the database. It does not mock the LLM. It does not bypass the auth layer. It does not patch the event bus. It runs against an environment that contains the real (or production-equivalent) versions of all the things the feature depends on.

This is a deliberate inversion of the unit-test pyramid for AI-delivered features. The case for unit-testing what the AI generated is weaker than for human-written code, because:

- The cost of writing the unit test is no longer human-borne (AI writes them too), so the discipline that made unit tests cheap-relative-to-integration-tests does not hold.
- The failure modes of AI-generated code concentrate in interface mismatch, prompt drift, and tool-wiring errors — exactly the failure modes that unit tests mask.
- The auxiliary assumptions (prompts, configs, tool definitions) are not test-coverable in the unit-test framing.

So Duhem’s checks are integration-or-larger by design. We don’t oppose unit tests; teams may keep them. But unit tests are not what Duhem provides, and unit-test pass is not evidence Duhem accepts.

### What this implies for environments

Verification environments must be production-equivalent. Duhem provides primitives for spinning up environments that include the real database engine (not in-memory mock), the real message bus (not stubs), the real upstream services (or production-faithful contract tests of them), and the real authentication layer.

> **Alignment note (2026-07-28, #347 — acquired browser sessions).**
> Replaying browser storage state does not bypass the authentication
> layer when that state was acquired by authenticating against the real
> identity provider during `setup:`. `ui/capture-session` makes that
> ambient result an explicit credential value; each consuming check
> receives a fresh context seeded from the declared baseline. Hand-writing
> an inline cookie would mock auth, so `session:` mechanically accepts
> only a whole-string `$` reference. At least one criterion should still
> exercise login itself; that authoring discipline remains human-reviewed
> rather than inferred by the judge. #548 extends seed inheritance to
> leaves and criteria; contexts remain fresh at every block boundary.
> Manifest-level session declarations are not supported.

This makes verification expensive relative to unit tests. That cost is acknowledged. It is the unavoidable price of holistic verification — and it is much cheaper than a production incident.

### What this implies for failure attribution

When a Duhem check fails, the verdict tells you the web is broken. Pinpointing which strand is wrong is human-led, supported by evidence. Duhem will not pretend to localize failures with confidence Duhem-Quine says cannot exist.

This is honesty about what verification can and cannot do. Localizing a holistic failure to a specific cause requires further investigation — log inspection, hypothesis testing, sometimes reproducing in a debugger. Duhem provides the evidence trail that makes that investigation tractable; it does not produce false certainty about cause.

**Alignment note (2026-11-15, #649 — native runs).** Duhem is the verification runner: one entry point runs every verification layer, gates on all of them, aggregates statistics and indexes evidence, without replacing test frameworks. The principal chose option A: required native runs contribute only to the effective gate, preserving `body_verdict`; native results never satisfy criteria or enter check assertions or expressions, while `required: false` remains diagnostic. This follows the effective-gate precedent for required cleanup (§10.3.5; #567/#615). Holistic checks and independent judgment are unchanged: a test the agent wrote itself can block a run but can never close a criterion.

**Alignment note (2026-11-15, #650 — distributed runs).** The principal decided that split and merge apply to every Duhem unit, not only native runs; each CI machine uses the existing `duhem run` command, with no artifact-import or manual-ship command. CI starts machines and owns the merge gate; automatic CI detection is convenience over `DUHEM_SHARD` and `DUHEM_RUN_ID`. Aggregation belongs to a Duhem server through one contract shared by the OSS dashboard and hosted hub. Distribution is CI-driven; queue mode remains a future possibility and a Duhem-managed worker pool is a separate product decision.

## 9. Workflow Stages

A verification cycle proceeds through five stages. Each stage has a defined automation level.

### Stage 1 — Define Criteria

**Automation**: Semi-automatic
**Trust property**: Human authoritative

The team authors criteria in natural language, optionally with AI assistance. AI may suggest criteria from feature spec, PR description, or design doc; humans accept, reject, or rewrite. A human review and explicit acceptance is required before criteria become the commitment for verification.

Output: a criteria file (`<feature>.criteria.md`) or criteria inline in a verification YAML file.

### Stage 2 — Author Checks

**Automation**: Semi-automatic
**Trust property**: Human review of mechanical translation

AI translates each criterion into one or more checks, generating the structured YAML. The translation is mechanical (deterministic predicates, named action types) so a human can read and verify the translation captures the criterion’s intent.

Authored checks are frozen after human review. They become the spec against which verification will run.

Output: YAML files containing verification definitions, organized by team convention. Filenames are free (`create-workspace.yml`, `verification.yml`, `tests.yml` — any). A root `duhem.yml` manifest at the project root may aggregate verification files and provide shared defaults.

### Stage 3 — Provision Environment

**Automation**: Semi-automatic
**Trust property**: AI provisions, human fallback

Duhem provisions the holistic environment needed for verification: deploy the artifact, ensure real database/messagebus/upstream services are present, seed the database, configure feature flags, set up authentication. AI agents may automate this with appropriate permissions; for cases where automation fails, Duhem exposes the same operations for human use.

Output: a verification environment that includes the actual web the artifact depends on.

### Stage 4 — Execute Checks

**Automation**: Fully automatic
**Trust property**: Mechanical

Duhem executes each check against the holistic environment. Steps perform actions and capture observations across the web. Assertions are evaluated as pure predicates. Each check produces a verdict and evidence.

The runner can execute an explicitly declared score step (`llm/score`, §10.5) to produce non-verdict evidence. Score steps run by default. Use `duhem run --no-scores` to record them as skipped without contacting their providers. The judge evaluates whether a check passed using deterministic assertions.

Output: per-check verdicts, per-criterion aggregations, run-level verdict, evidence trace.

### Stage 5 — Deliver Verdict

**Automation**: Semi-automatic
**Trust property**: State-machine enforced

The verdict is published to the configured delivery surface (PR check, Slack, dashboard). Merge/deploy gating is enforced by the state machine — a `fail` verdict blocks; `inconclusive` triggers configurable escalation (block by default, can be relaxed); `pass` allows progression.

Override of `fail` to allow merge requires explicit human action with an audit trail. AI agents cannot self-grant override.

Output: a delivered verdict, an enforced gate, an audit record.

## 10. The Verification Definition

A **Verification Definition** is the structured YAML artifact that contains criteria and their checks for a given feature. It is the primary structured input Duhem consumes.

The Verification Definition is a *format*, not a filename. Files containing a Verification Definition can be named any way the team prefers (`create-workspace.yml`, `tests.yml`, `verification.yml`, `acceptance-checks.yaml` — all valid). Duhem identifies Verification Definitions by content, not extension.

The Duhem schema underlying Verification Definitions is YAML, inspired by GitHub Actions’ surface form (jobs/steps/uses/with) and borrowing Arazzo’s declarative outputs and runtime expressions, but bound to neither standard.

### 10.1 File organization

Duhem supports three file organization patterns. Teams choose what fits.

#### Pattern A: Single file, direct execution

Suitable for small projects or quick verification. One YAML file contains the full Verification Definition; the user invokes Duhem against it directly.

```bash
duhem run create-workspace.yml
```

No root manifest needed. The file’s content self-identifies as a Verification Definition by the presence of a top-level `criteria:` field (`verification:` is the human-readable name, not the discriminator — see §10.2).

#### Pattern B: Co-located per-feature, with root manifest

Suitable for SDD repositories where each feature is a directory containing its own spec, code, and verification.

```
features/
  create-workspace/
    spec.md                # SDD feature spec (free-form markdown)
    verification.yml       # Verification Definition for this feature
    src/                   # implementation
  login/
    spec.md
    verification.yml
    src/
duhem.yml                  # root manifest, aggregates all verifications
```

The root `duhem.yml` manifest declares which files to aggregate and provides shared defaults. Tool execution:

```bash
duhem run                     # runs all verifications declared in duhem.yml
duhem run --filter login::*   # runs a subset
```

`--filter` takes a three-axis selector `[<verification>::]<criterion>[::<check>]` (glob-aware) — see §10.4. A bare `login` is read as a *criterion* glob, not a feature name; to scope to the `login` verification use `login::*`.

#### Pattern C: Centralized verification directory

Suitable for legacy structures where features are not first-class directories.

```
verifications/
  create-workspace.yml
  login.yml
  billing/
    subscription.yml
    invoice.yml
duhem.yml                  # root manifest
```

Same root manifest pattern as B, just different file layout.

#### Pattern D: Co-located in the target repo (cross-repo verification)

Suitable when Duhem verifies a *product it does not itself ship* — a regression suite for a separate codebase. The Verification Definition lives in the **target product's** repository, co-located with the code it exercises, and declares its target coordinate with `project:` (§10.4). The product's own CI runs `duhem/run` against itself, and Duhem's dogfood CI runs the suite from the target ref; either way the verifier/target relationship is recorded with provenance (§11.1). Duhem is used here as a *tool*, not a host: this is how it verifies separate products without hoarding their checks. Only Duhem's own self-verification VDs stay in `onsager-ai/duhem`; the trust that matters is mechanical judgment plus a self-consistent Duhem contract, not VD location (§11.2). Optional per-repo CODEOWNERS on the VD path and hub-recorded verdicts remain available as lightweight review/evidence discipline.

The concrete layout is a **`.duhem/` directory** at the product repo root — hidden and tool-namespaced like `.github/` or `.vscode/`, so it reads as "this repo adopts the Duhem tool" and never collides with the product's own `verifications/` or test folders:

```
product-repo/           # the target PRODUCT repo (not onsager-ai/duhem)
  .duhem/
    duhem.yml                 # root manifest (§10.4) — aggregates the suite
    factory-cli/
      duhem.yml               # leaf Verification Definition
      criteria.md             # human criteria prose
  packages/                   # the product's own code
  package.json
CODEOWNERS                    # /.duhem/  @<org>/duhem-verifier  (optional guard)
```

Inside `.duhem/` the Pattern B / Pattern C shape applies unchanged — a root `duhem.yml` manifest plus per-VD subdirectories (or flat leaf files). The verifier runs the suite two ways (`docs/duhem-spec.md` §11.2, §12.1):

- **Mode A — the product self-gates.** The product's own CI runs `duhem run .duhem/duhem.yml` (via the `duhem` CLI directly, or `duhem/run` with `verification-source: workspace`) as a required check on its PRs. The product owns and may edit its VD; the CODEOWNERS stanza on `/.duhem/` routes VD edits to a verifier reviewer.
- **Mode B — Duhem monitors drift.** Duhem's dogfood CI checks the product out at a ref and runs its `.duhem/` suite with the freshly-built `duhem`, so a Duhem change that would break a consumer's VD turns red before it ships. This is the reframed dogfood — drift monitoring, not a trust seam.

A ready-to-copy `.duhem/` skeleton, CODEOWNERS stanza, and Mode A CI snippet live in [`templates/product-repo/`](../templates/product-repo/).

### 10.2 Self-identification

Duhem loads a `.yml`/`.yaml` file by sniffing its top-level keys, not its filename:

- A **leaf** Verification Definition is identified by a top-level `criteria:` field.
- A **root manifest** (§10.4) is identified by a top-level `verifications:` field.
- `verification:` is the human-readable *name* of a definition, not a discriminator. A file carrying only `verification:` and no `criteria:` does **not** load as a Verification Definition.

The two discriminators are mutually exclusive. A file with **both** `criteria:` and `verifications:` is ambiguous and fails to load; a file with **neither** is not silently skipped — it is a hard load error that names both expected keys. A glob (§10.4) that matches a wrong-shape file (or a nested manifest) fails the whole load rather than quietly dropping it, so a typo surfaces instead of silently shrinking the run. (A glob that matches *zero* files is a non-fatal warning, not an error.)

This content-based identification lets Duhem coexist with other YAML in the repo (CI configs, Helm charts, etc.) without filename conflicts — but every file a manifest *points at* must resolve to a leaf or manifest shape.

### 10.3 Verification Definition structure

Values like `$inputs.workspace_name` below are **runtime expressions** (§10.7). Substitution is whole-string only: a `$`-leading `with:` value must be a bare `$…` reference, a `$runtime.<fn>(…)` call, or a parameterized `$pages.<page>.<element>(…)` reference and is resolved to its evaluated value; strings not beginning with `$` pass through literally. `$pages` is the deliberate map-valued case: the locator node is spliced first, then any authored `$inputs.*` inside that node resolves in the leaf's context. There is no embedded `{{…}}` expression interpolation — to compose a scalar, use `$runtime.format(…)` / `$runtime.concat(…)` (§10.7), not string templating. Input `default:` values are taken literally and are never evaluated as expressions.

#### Inputs, acquired values, and secret masking

An input may declare `env: VARIABLE_NAME` as a process-environment fallback. Resolution order is `--inputs` (last merged value) → selected Duhem profile → the input's process `env:` → `default:`. Because `env:` is below both explicit sources, adding it never changes a run that already supplied the input. An unset input with no remaining source is an environment failure at run time and produces `inconclusive:environment_error`; it is not a validation failure or a product `fail`.

`duhem run` sources that process-environment rung from a discovered `.env`
without replacing variables already exported by the caller. Discovery starts
at the root-manifest directory when one is available, otherwise at the current
directory, and stops at `.git`; `--env-file` selects another file and
`--no-env-file` disables sourcing. The supported syntax is intentionally
limited to `KEY=VALUE`, optional `export `, blank/comment lines, trailing
comments on unquoted values, single/double quotes, and `\n` / `\t` escapes in
double quotes. Interpolation, multi-line values, and inheritance chains are
not supported.

Ambient configuration has a strict two-class boundary. Operational knobs may
change *how* a run executes (headed mode, slow motion, Node/sidecar/browser
selection, and browser-install suppression) but never its claim. Semantic
parameters change *what* is tested or what passes: timeouts, target URLs, and
credentials must enter through declared `inputs:` plus `env:` (or authored
root-manifest `defaults:` for suite-wide timeouts), never through a global
ambient override. This visibility is necessary because an identical VD must
not silently mean something different in CI. In particular there is no
ambient default-timeout variable.

For a value shared across a manifest suite, put the full declaration under the manifest's top-level `inputs:` and let each consuming leaf declare the name as `{ inherit: true }` under its own `inputs:`. The manifest declaration owns `type`, `env:`, and `default:` while the leaf may add `secret: true`; the selected `profiles:` entry continues to supply a value. Resolution is `--inputs` → selected profile → manifest `env:` → manifest `default:`. The leaf opt-in keeps its declaration surface closed: a `$inputs.<name>` it did not declare remains a validation error even when the manifest declares that name.

`secret: true` registers the resolved value for exact, case-sensitive substring masking. Secret inputs cannot have `default:` values: credentials belong in process or selected profiles, or in an explicit operator-supplied input. Duhem also registers the value's standard-base64, percent-encoded, and JSON-string-escaped forms. Every matching recorded text occurrence becomes `[redacted:<input_name>]` at the two output boundaries: evidence (event payloads, text artifact blobs, and bundle exports) and terminal presentation. Each text artifact records non-zero replacement counts by input name; the dashboard renders those counts so aggressive masking is visible. Values shorter than eight characters or equal (case-insensitively) to the small default list `admin`, `changeme`, `password`, `secret`, `test`, or `token` warn at run time because they commonly over-mask durable evidence. The threshold and list are defaults that may become tunable later, not validation gates.

Credentials acquired by an action use the same registry. A step's optional
`secret_outputs:` list names paths into its raw action outputs:

```yaml
- id: login
  uses: api/call
  secret_outputs: [body.data]
  with:
    method: POST
    url: $inputs.login_url
    body: { username: $inputs.username, password: $inputs.password }
- id: read
  uses: api/call
  with:
    method: GET
    url: $inputs.projects_url
    headers: { Authorization: $steps.login.outputs.body.data }
```

The path must begin with an output declared by the action contract and resolve
to one scalar value. `body.data` and `body.items[0].key` are valid when those
leaves are scalar; `body` when it is an object, and `body.items` when it is an
array, are errors. An authored declaration does not register an aggregate's exact serialization
or recursively mask all its leaves: the first rarely recurs byte-for-byte in
evidence, while the second can over-mask unrelated values. A trusted action
contract may declare an output path secret by default, so actions that
structurally produce credentials need no authored `secret_outputs:` entry. Contract
metadata may deliberately name a structured credential:
`ui/capture-session.state` is replaced as one exact JSON subtree at the
evidence boundary, rather than asking an author to enumerate its cookies and
local-storage leaves.

Registration happens after the action returns and before any evidence for that
step is written. The producing step's own observations and all later events
therefore use `[redacted:<step_id>.<path>]` (for example,
`[redacted:login.body.data]`). Masking is intentionally not retroactive:
events committed before a value is acquired and registered stay unchanged.
Buffering the entire run to revisit them would break streaming evidence; a
future feature must not register an input-derived value late because that value
could already have appeared.

The guarantee is deliberately about recorded text, with two residual gaps. First, screenshots and video are pixels and are not masked; a credential rendered by the application can therefore remain visible in `capture/screenshot`, `capture/step-screenshot`, or `capture/video`. Second, transformations beyond the three registered encodings — including hashing, chunking, and application-specific reformatting — do not exact-match and are not masked. Authors should choose realistic, high-entropy fixtures and avoid rendering credentials in the application under test.

#### Authenticated browser checks

`ui/capture-session` has no `with:` fields and returns `state`, Playwright's
opaque storage-state object (cookies plus per-origin local storage). The action
contract declares `state` secret, so a VD never needs an authored `secret_outputs:`
entry for it. Capture login once in `setup:`, then select that value on each
authenticated check:

```yaml
verification: Authenticated workspace access
inputs:
  login_url: { type: string }
  workspaces_url: { type: string }
  password: { type: string, secret: true }

setup:
  - uses: ui/navigate
    with: { url: $inputs.login_url }
  - uses: ui/type
    with: { locator: { label: Password }, text: $inputs.password }
  - uses: ui/click
    with: { role: button, name: Sign in }
  - id: session
    uses: ui/capture-session

criteria:
  - id: AC-1
    description: An administrator can see the workspace list.
    checks:
      - id: AC-1.1
        session: $setup.session.outputs.state
        steps:
          - description: Open the workspace list
            uses: ui/navigate
            with: { url: $inputs.workspaces_url }
          - description: The Workspaces heading is offered
            uses: ui/assert-element
            with:
              locator: { role: heading, name: Workspaces }
              expected: visible
```

Scalar `session:` may be declared on a leaf, criterion, or check. Omission
inherits the nearest declaration (check → criterion → leaf); explicit
`session: ~` selects signed out and stops inheritance. A non-null declaration
must be one whole-string `$` path reference to acquired storage state.
Each scope resolves its seed when its first browser context opens, then
reuses that immutable seed across its children and retries. Leaf declarations
may reference declared `$inputs` only; criterion declarations may also read
leaf `$setup.*` outputs; check declarations (including named entries) may
also read criterion setup outputs. No declaration may read its own setup,
or check-body outputs. Diagnostics include the declaration location.
Checks retain their existing environment and locator reference support.

Every leaf/criterion/check setup or teardown block, flow cleanup block,
and check body opens **fresh** contexts from its effective seed, and closes
them at block end. Mutations never cross these context boundaries. A block
without browser actions opens no contexts. An unresolvable or rejected seed
causes an environment failure in the consuming block.

The check's `check_finished` evidence records only `session_source` (the
literal expression) and `session_digest` (lowercase SHA-256 of the resolved
JSON). The digest proves that checks or runs used the same baseline without
putting the credential into the trace, export bundle, or dashboard.

**Named browser sessions** (#508). A check can instead declare `sessions:`,
a map of bare name to an acquired-state expression or `~` for a deliberately
signed-out context. `session:` and `sessions:` on a check are mutually exclusive.
Every browser-driving step in a named-session check must select a declared name;
including its check-level `setup:` and `teardown:`; there is no implicit default.
Each lifecycle block opens fresh contexts for the entries; it never shares the
body's live contexts. A `call:` step may select a named context for its flow:
inner browser steps without a selector inherit it, while inner declarations
win. This is expanded at load time, including nested calls. A call selector
outside a named-sessions check is invalid. A step-level `$` expression is invalid: put the
expression in the check's `sessions:` map. `api/*`, `db/*`, and `cli/*` steps
reject `session:` with a source location.

```yaml
verification: Independent permission change
inputs:
  base_url: { type: string, default: "http://localhost:3000" }
  admin_state: { type: object }
criteria:
  - id: AC-1
    description: A permission grant is visible through the user's independent login.
    checks:
      - id: AC-1.1
        sessions:
          admin: $inputs.admin_state
          user1: ~
        steps:
          - session: admin
            uses: ui/navigate
            with: { url: '$runtime.format("{}/admin", $inputs.base_url)' }
          - session: admin
            uses: ui/click
            with: { role: button, name: Grant access }
          - session: user1
            uses: ui/navigate
            with: { url: '$runtime.format("{}/reports", $inputs.base_url)' }
          - session: user1
            uses: ui/assert-url
            with: { matches: /login }
```

The complete login/grant/independent-user flow, including a runnable application,
is in `verifications/named-sessions-example/`. Root-manifest
`defaults.max_sessions` is an optional integer ceiling, default **4**. Declaring
more contexts is a validation error at the check's `sessions:` source location.
The ceiling counts contexts open **at once** within a check; a runtime guard
fails closed with an engine error naming the check and ceiling. Lifecycle
contexts close before the next block opens, so their peak is the named count.

Each `setup_started` event for a block that opens contexts includes optional
`session_source` and `session_digest` fields. Scalar contexts use the same
expression and SHA-256 shape as `check_finished` (null for signed out); named
contexts use maps keyed by context name, with null for signed-out entries.
No storage-state credentials are recorded. Browser-free blocks omit the fields.
See `verifications/session-cascade-example/` for a validation-only browser example.
A single-entry map is allowed, with an authoring nudge toward the scalar form.
Step events and screenshots, DOM, network and replay captures carry the selected
session name. The dashboard labels steps and offers a separate replay per context.
Definitions using neither session field retain their existing wire shape.

**Locators.** UI actions (`ui/click`, `ui/type`, `ui/assert-element`, `ui/select`) address an element by exactly one *primary strategy*: `role` (paired with an optional `name`), `label` (associated label text — how to reach an input with no ARIA role, e.g. `type=password`), `testid` (the `data-testid` attribute), `placeholder`, `css` (a raw CSS selector escape hatch), `xpath` (a raw XPath selector escape hatch), or a standalone `text`. A `text` substring may additionally *filter* a non-text primary, and a recursive `scope:` narrows the search to inside a container. Prefer `role`, `testid`, or `scope:` + `text:`; use `css:` or `xpath:` only when those cannot reach the element, because markup-coupled selectors—especially absolute XPath paths—break readily as markup changes. `ui/click` takes these fields inline in its `with:`; the other actions nest them under `locator:`. Two primaries at once, or none, is rejected. Each named strategy maps to the corresponding Playwright selector engine.


**Keyboard and focus.** `ui/press { key, locator?, timeout? }` takes a Playwright
key name, single character or `+`-joined chord (`Enter`, `Tab`, `Shift+Tab`,
`Control+a`); an empty key is rejected when `with:` is parsed and an unknown key
name fails the step with the driver's message. With a `locator` it uses
`locator.press` (waits for actionability, focuses the element, presses). Without
one it uses `page.keyboard.press` and dispatches to whatever is focused. The
`target` output, `{tag, id, role, name}`, describes the receiving element sampled
before dispatch: the located element, or the `activeElement` of the deepest
focused document (`tag: body` when nothing is focused; absent fields are `null`).
`role` is the explicit `role` attribute or the implicit role of common tags;
`name` is an approximation of the accessible name (`aria-label`, then
`aria-labelledby` text, then trimmed text content capped at 200 characters), not
the full computation. `ui/focus { locator, timeout? }` is programmatic focus, not a
user gesture; to verify keyboard focus movement, press `Tab` and assert
`expected: focused`. `ui/assert-element` `expected: focused | not_focused` waits up
to the deadline and reports `satisfied` like the other states. The locator must
resolve to exactly one element (ambiguity is an error; an absent element is never
`not_focused`). Focused means the element is the `activeElement` of its own
document and that document has focus, including inside `frame:` documents. The
[executed keyboard and focus example](../verifications/keyboard-focus-example/duhem.yml)
runs against a local browser fixture in CI.

**Frames.** An optional `frame: <Locator>` selects the iframe containing
the target for every locator-taking UI action, including `ui/extract`.
For example, `{frame: {testid: report-shell-iframe}, role: heading, name:
Weekly report}` addresses the heading inside that document. A frame
locator can itself contain `frame:` for nested documents; same-origin
and cross-origin frames use the same browser-driver path. Frame entry
precedes the target's `scope:` and primary strategy. `scope:` always
selects a container in the current document and cannot contain `frame:`.
Inline and named `$pages.*` locators have identical semantics.

Timed actions share their deadline between frame attachment/document
readiness and the inner action. A frame must resolve to exactly one
iframe document, including for `hidden` and `not_exists` assertions;
an unavailable frame never proves that an inner element is absent.
Missing inner elements retain each action's existing wait/failure
semantics. Snapshot extraction and counts reject unavailable or ambiguous
frames. Reports retain the authored frame locator and identify it in
target descriptions. Screenshots remain of the parent page; target
rectangles include frame offsets. The [executed iframe example](../verifications/iframe-example/duhem.yml)
covers named locators, assertions and interactions against a two-origin
browser fixture in CI.

```yaml
# Any filename. Self-identifies by top-level fields.
verification: Create workspace E2E
spec_ref: docs/features/create-workspace.md  # link to feature spec (optional)

inputs:
  workspace_name:
    type: string
    default: "test-workspace"             # input defaults are literal — not templated (§10.7)

setup:                                  # runs once before all criteria
  - uses: ui/navigate
    with: {url: "/dashboard"}
  - uses: ui/assert-element
    with:
      locator: {testid: "signed-in-user"}
      expected: visible
      timeout: 20s

criteria:
  - id: AC-1
    description: |
      A user can create a workspace from the dashboard. The new workspace
      becomes immediately visible in their workspace list, and the user
      is navigated to the workspace's home page. No errors are shown.
    checks:
      - id: AC-1.1
        description: API responds correctly to creation request
        steps:
          - uses: ui/click
            with: {role: "button", name: "Create Workspace"}
          - uses: ui/type
            with:
              role: "textbox"
              label: "Workspace Name"
              value: $inputs.workspace_name
          - uses: ui/click
            with: {role: "button", name: "Create"}
          - uses: api/observe
            id: api_call
            with:
              method: POST
              path: /workspaces
              timeout: 3s
            outputs:
              status: response.status
              workspace_id: response.body.id
        assertions:
          - $steps.api_call.outputs.status == 200
          - type_check:
              value: $steps.api_call.outputs.workspace_id
              is: uuid

      - id: AC-1.2
        description: Workspace appears in user's workspace list
        steps:
          - uses: ui/assert-element
            id: list_check
            with:
              locator:
                role: listitem
                text: $inputs.workspace_name
              scope: {role: "list", name: "Workspaces"}
              expected: exists
              timeout: 5s
            outputs:
              satisfied: satisfied
        assertions:
          - $steps.list_check.outputs.satisfied == true

      - id: AC-1.3
        description: User is navigated to workspace home
        steps:
          - uses: ui/assert-url
            id: nav_check
            with:
              matches: "^/workspaces/[0-9a-f-]+$"   # regex; step outputs are check-scoped, so match the route shape
              timeout: 3s
            outputs:
              satisfied: satisfied
        assertions:
          - $steps.nav_check.outputs.satisfied == true

      - id: AC-1.4
        description: No error UI is shown
        steps:
          - uses: ui/assert-element
            id: error_check
            with:
              locator: {role: "alert"}
              expected: not_exists
            outputs:
              satisfied: satisfied
        assertions:
          - $steps.error_check.outputs.satisfied == true
```

Notice that AC-1.1 alone exercises five different layers: UI input capture, UI button activation, network observation, API response shape, and ID semantics. That is intentional. The check verifies a slice of the holistic web.

The example above writes the `id` / `outputs: { satisfied: satisfied }` / `$steps.<id>.outputs.satisfied == true` plumbing in full to show the mechanism. In practice most assert steps don’t need it — see the implicit-judgment shorthand in §10.3.2.

#### 10.3.1 Environment provisioning (`provision:`)

A Verification Definition may declare an optional top-level `provision:` block of operator-supplied lifecycle hooks for the system-under-test (§9 Stage 3). When present, the runtime forks `up:` once before `setup:`, polls the optional `ready:` probe before the first criterion, and forks the optional `down:` after the criteria loop completes — regardless of verdict.

```yaml
verification: Create workspace with a provisioned environment
provision:
  up: ./scripts/up.sh            # required — brings the SUT up; runs once before setup:
  down: ./scripts/down.sh        # optional — torn down after the criteria loop, regardless of verdict
  ready:                         # optional readiness probe, polled after up: exits 0
    http:
      url: http://localhost:3000/healthz
      expect_status: 200         # defaults to 200
      timeout: 60s               # total time to keep polling before giving up
criteria:
  - id: AC-1
    description: The dashboard is reachable once the environment is up.
    checks:
      - id: AC-1.1
        steps:
          - uses: api/call
            id: health
            with:
              method: GET
              url: http://localhost:3000/healthz
            outputs:
              status: response.status
        assertions:
          - $steps.health.outputs.status == 200
```

Failure policy is **inconclusive, never false**: a non-zero `up:` exit (or an unrunnable script) yields a run verdict of `Inconclusive(environment_error)`; a `ready:` probe that exhausts its `timeout:` yields `Inconclusive(timeout)`. A failed `up:` skips teardown (nothing came up to tear down); `provision.down:` failures are recorded as diagnostic evidence and never alter the verdict. Only flow `cleanup:` (§10.3.5) supports the required cleanup gate. Relative script paths resolve against the Verification Definition's directory. `up:`/`down:` scripts run under the runtime's sanitized subprocess environment (§9 Stage 3, §11.1 Runtime). The `ready:` catalog is closed at `http:` for v1.

A manifest can also provision **one shared environment for the whole suite** rather than per-leaf — see the manifest `provision:` block in §10.4.

#### 10.3.2 Implicit judgment (judging steps)

An action whose contract emits a boolean `satisfied` output — `ui/assert-element`, `ui/assert-url`, `api/poll`, `db/observe` — is a **judging action**. A judging step **implicitly asserts `satisfied == true`**: it contributes one assertion outcome to the check’s verdict without any `assertions:` entry. So the four checks above collapse to their steps alone — no `id`, no `outputs:`, no `$steps.…` line:

```yaml
      - id: AC-1.2
        description: Workspace appears in user's workspace list
        steps:
          - uses: ui/assert-element
            with:
              locator: {role: listitem, text: $inputs.workspace_name}
              scope: {role: "list", name: "Workspaces"}
              expected: exists
              timeout: 5s
```

Rules:

- Membership is **catalog-driven**, not name-driven: a step judges iff its action’s contract lists a `satisfied` output. Custom actions that emit `satisfied` participate automatically.
- Binding `satisfied` in the step’s `outputs:` **opts out** — the author is taking manual control (e.g. to combine several steps into one disjunctive assertion), so the implicit assertion and its gate are both suppressed; only the explicit `assertions:` judge that observation. Binding any *other* output (`count`, `actual`, `body`) does not opt out.
- A gated judging step contributes no assertion;
  an errored, unknown-action, or environment-failed judging step
  contributes `inconclusive` with the same cause it would give an
  explicit assertion — never a silent `pass`.
- `assertions:` is therefore optional. A check with neither `assertions:` nor any judging step is rejected at validate time (there is nothing to judge).

Implicit and explicit judgment compose: a check may carry both, and the fold sees every outcome. This is a spelling convenience over the §7.6 verdict rule, not a new judgment path.

#### 10.3.3 Step gating (`if:`)

Every check starts with a clean gate state. The default `if: success`
runs while that check has no earlier failed step. `if: always` is for
cleanup that must run on either path, and `if: failure` is for
diagnostics that are useful only after failure:

```yaml
steps:
  - id: save
    description: Save the workspace
    uses: ui/click
    with: { role: button, name: Save }
  - description: Capture diagnostics only when save failed
    uses: cli/invoke
    if: failure
    with: { command: ./scripts/collect-diagnostics.sh }
  - description: Always release the test lease
    uses: api/call
    if: always
    with: { method: DELETE, url: $inputs.lease_url }
```

**A Verification Definition is total.** Every VD provably terminates,
and the maximum number of steps a check can execute is computable from
the Verification Definition alone, before the run. Validation rejects a
definition whenever that bound cannot be computed; `duhem resolve`
reports the per-check worst-case step count. The bound is computed by
walking the step tree after flow expansion: the sum of its leaf steps,
with each `for_each:` body multiplied by its `max:`.

This boundary forbids `while` and every other condition-driven form of
repetition, recursion of any kind, unbounded iteration, unbounded
nesting, and any construct that would make the step-count bound
uncomputable. It permits value-based conditions, bounded iteration over
a finite set, and the existing `Expr` grammar unchanged. Bounded
iteration without recursion is primitive recursion: it gives VDs real
control flow without making them Turing-complete. The existing
`MAX_FLOW_DEPTH` limit and rejection of flow cycles (for example,
`flow X forms a cycle (a -> b -> a)`) are instances of this totality
commitment, not standalone guards.

Value-based conditions reuse the existing `Expr` grammar verbatim and
are available on non-judging `setup:` and `teardown:` steps (Tier 1) and
on check steps (Tier 2). A condition on a step that produces judgments
can shrink the check's claim set, which would create a run-dependent
false green unless the report makes the reduced claim set visible; on
check steps the count of gated judging steps is therefore recorded and
rendered even when the check passes (§7.6). Setup and teardown produce
no judgments by design, so that risk is structurally absent there.
`success | always | failure` remain the default and are unchanged. A
condition that cannot be evaluated fails its lifecycle step; on a check
step it makes the check `inconclusive:missing_observation` with the step
and reference named, and the run continues (§7.6). Inability to decide
is never silently treated as false. Condition references are validated
against declared inputs and earlier steps (lifecycle steps for lifecycle
conditions; earlier steps in the same check, `$setup`
and action-contract outputs for check conditions); forward and
self references are invalid, with source locations.

**Bounded iteration (`for_each:`)** is the other Tier 1 / Tier 2 split
this totality boundary makes room for, alongside value-based `if:`
(spec #443). A step carrying `for_each:` names a source expression
that must evaluate to an array; the array is read exactly once, when
that step is reached — no re-evaluation between iterations, no
re-entry. `max:` is mandatory, not defaulted: it is what makes
`max × len(body)` a computable worst-case step count for #444.
Exceeding `max:` is a failure naming the actual count and the ceiling,
never a silent truncation to the first `max` elements — that would
report having verified less than the Verification Definition budgeted
for, the false-green shape §7.6 exists to prevent. An empty array is
zero iterations, not an error. The loop body is exactly one of a
single `uses:` action, a `call:` to a named flow, or an inline
multi-step `steps:` list — never more than one. Loops do not nest: no
step anywhere under a `for_each:`, groups included, may itself carry
`for_each:`, capping loop nesting at depth 1. `as: <name>` binds the current element for the body's
duration; `$<name>` is a validation error anywhere outside that body,
and lifecycle body ids remain local to that body. In a check (#521),
`assertions:` can reference its loop body's `$steps.<id>.outputs.*`:
the full assertion list is evaluated once per iteration against that
iteration's observations. N rows and M assertions produce N × M
outcomes with zero-based iteration ordinals; a failing row does not
prevent later rows from recording outcomes. Ordinary flow calls retain
their private ids and declared output projections (§10.3 hygiene).
An empty judging loop produces `Inconclusive(EmptyAggregation)`.
The judge's existing fail-wins, then inconclusive, then pass fold is
unchanged. Loops may also be declared in reusable flows; expansion
retains the same mandatory bounds and depth-one limit.

**Step groups (`steps:`)** make `steps:` a body form on any step (spec
#614): every step declares exactly one of `uses:`, `call:` or `steps:`,
and `for_each:` is a modifier that repeats it. A group is a scope and a
label, not a sequence boundary. It may carry `id:` (a label),
`description:`, `if:` and `session:`; it may not carry `with:`,
`outputs:`, `secret_outputs:`, `as:` or `max:` unless it also carries
`for_each:`, which keeps the loop-body semantics above. Groups are valid
wherever steps are: check `steps:`, leaf/criterion/check `setup:` and
`teardown:`, flow bodies, and flow `cleanup:`.

```yaml
steps:
  - id: prepare
    description: Prepare the workspace
    steps:
      - { id: mk, uses: cli/invoke, with: { command: [sh, -c, "printf ok"] } }
      - { id: chk, uses: cli/invoke, with: { command: [sh, -c, "true"] } }
  - id: diagnostics
    if: failure
    steps:
      - { uses: cli/invoke, with: { command: [sh, -c, "echo diag"] } }
```

A group's `if:` (status or value form) is evaluated once, at group entry,
against the current gate state. If it is false, every step inside is
recorded as skipped and names the group as the cause. Steps inside
evaluate their own `if:` against the shared check gate state, so a
failure inside a group gates later default steps both inside and after
it, and `if: failure` / `if: always` inside a group behave as at top
level. A group's `if: always` or `if: failure` is also the default for the
steps inside that declare no `if:` of their own, as a call-site `if:` is for
the steps its flow expands to; a diagnostics group therefore runs its steps
on the failure it exists for. Value conditions follow the Tier 2 claim-set rule: judging steps
gated off by a group-level value `if:` count as gated judging steps.
Step ids inside a group share the enclosing namespace
(`$steps.<id>`, `$setup.<id>`) and stay unique across the whole tree; a
group `id:` is a label only, and `$steps.<group-id>` is a validation
error. In a named-sessions check, `session: <name>` on a group fills
inner `ui/*` steps that declare none and an inner declaration wins, so an
enclosing group satisfies the every-`ui/*`-step-names-a-session rule.

Groups nest, bounded by the same depth limit as flows
(`MAX_FLOW_DEPTH`). The loader lowers each group into the enclosing
sequence at the point flows are expanded, so the runtime executes one
flat sequence and the worst-case step count is the sum of leaves. Each
inner step's evidence carries its group path (labels, or sibling
positions for an unlabelled group) as an optional field; traces without
it still read. A worked example lives at
`verifications/step-groups-example/duhem.yml`.

### Schema impact — bounded judging iteration (#521)

- **Category:** additive.
- **Surfaces touched:** VD validation, runtime expressions, evidence schema.
- **Fields added/renamed/removed:** optional `iteration: u32` on
  `AssertionOutcome` and `AssertionEvaluated`, matching `FlowOrigin.iteration`.
- **Migration:** none; absent iteration fields deserialize as `None` and
  ordinary assertions omit the field when serialized.
- **Version decision:** `duhem_schema::SCHEMA_VERSION` stayed **0.4.4**
  at landing, per the dedicated release-cut process; the **v0.4.5** cut
  carries this additive change.
- **CHANGELOG.md entry:** the additive #521 entry records judging loops
  and assertion iteration identity.
- **Worked example:** [per-row validation](../verifications/for-each-rows-example/duhem.yml).


The outcome gate vocabulary remains `success | always | failure`, and
omission remains identical to `if: success`. A gated step emits a
`StepOutcome::Skipped` evidence record with the causing step in its
reason and contributes no implicit assertion. Explicit assertions are
evaluated only after the step sequence and therefore cannot gate later
steps; an explicit assertion that references a skipped step is not
evaluated and is omitted. A check where nothing was judged remains
inconclusive.

An engine error raised while resolving or dispatching a step also closes
the gate on that step instead of escaping the loop immediately. The
remaining `if: always` and `if: failure` steps emit their ordinary
started/finished evidence, then the original engine error aborts the run.
Cleanup that runs after a failed step is evidence only: its own action or
implicit-judgment failure cannot turn an inconclusive check into a fail.
When a check is retried, this cleanup runs once per attempt, so cleanup
steps must be idempotent.

#### 10.3.4 Leaf cleanup (`teardown:`)

Browser actions in leaf setup and teardown use fresh contexts seeded from
the leaf's `session:`. Cleanup starts from the seed, not setup's live state.

A leaf Verification Definition may pair `setup:` with action-model cleanup:

```yaml
setup:
  - id: fixture
    uses: api/call
    with: { method: POST, url: $inputs.records_url }

teardown:
  - uses: api/call
    with:
      method: DELETE
      url: $runtime.format("{}/{}", $inputs.records_url, $setup.fixture.outputs.body.id)
```

`teardown:` runs after the criteria loop and before leaf
`provision.down:`, including when the criteria loop aborts with an engine
error, when `setup:` aborted partway through, and when `setup:` is empty
or dispatched no action at all — a declared `teardown:` always runs once
its level is entered. Teardown action failures and teardown-local engine
errors are recorded as phase-tagged step evidence and never alter the
verdict or replace the original error. `--keep-env` skips both
`teardown:` and `provision.down:`—it leaves the world as the run left
it. Per-step `if:` on a teardown step still applies as usual: cleanup
that assumes `setup:` created something must guard itself with `if:`.
The field is leaf-only; root manifests do not define a suite teardown or
a shared `$setup` output scope.

> **Alignment note (2026-09-23, #543/#547 — teardown no longer paired
> with setup).** Leaf `teardown:` previously ran only if the same-level
> `setup:` had dispatched at least one action (spec on issue #409). The
> design review of #543 removed that pairing: a declared `teardown:` is
> a commitment to clean up, and skipping it silently because `setup:`
> happened to dispatch nothing left cleanup unexercised with no error
> and no report line. §10.3.6 carries the matching change for criterion
> and check level.

`setup:`/`teardown:` steps may also invoke a reusable flow directly —
`- id: cleanup, call: delete_skill, with: { slug: $inputs.slug }` — with
the same `params:`/`with:` validation, and the same load-time expansion
into flattened, namespaced action steps, a check's own `call:` gets
(§10.4). This is the same flow machinery `for_each:`'s `call:` body form
already used here (§10.3.3); the direct form just drops the loop. Every
expanded inner step still carries the `flow` origin (name, invocation
id, inner index) in its evidence, with no `iteration` — a direct call
runs its flow's steps once, not once per element. A failing step inside
a `setup:` flow aborts setup exactly like any other setup step; inside a
`teardown:` flow it is evidence only and teardown continues. A flow
`secret: true` param stays masked in this evidence the same way it is
in a check. The one difference from a check's `call:` is the accessor a
later step in the *same* block uses to read the call's declared
`outputs:`: `$setup.<call-id>.outputs.<name>`, not `$steps.*` — `$steps`
is check-scoped (§10.7) and a lifecycle block never resolves it. A
`for_each: [x]` wrapper used only to reach a flow with one iteration may
be dropped in favor of this direct form.

#### 10.3.5 Flow cleanup (`cleanup:` and `cleanup_policy:`)

A flow may declare a `cleanup:` half next to its `steps:`, so a resource and its
removal are declared once and take the flow's typed `params:`.

```yaml
flows:
  scratch_file:
    params: { prefix: { type: string } }
    steps:
      - id: create
        uses: cli/invoke
        with: { command: [sh, -c, 'f=$(mktemp "/tmp/$1.XXXX"); printf %s "$f"', --, $params.prefix] }
    outputs: { path: $steps.create.outputs.stdout }
    cleanup:
      - uses: cli/invoke
        with: { command: [rm, -f, $steps.create.outputs.stdout] }
```

`cleanup:` is a list of steps; `cleanup_policy: required | diagnostic_only` is
valid only together with it, defaults to `required`, and is omitted when
serialized at the default. Cleanup steps may read `$params.*` and the **same
call's** body outputs as `$steps.<body-id>.outputs.*` (also earlier cleanup
steps of that flow); a `$inputs.*` reference, a step the flow does not declare,
or any reference to a cleanup step from outside the flow is a validation error
with a location. `for_each:` steps are accepted inside `cleanup:` and validate
and expand exactly as in a `teardown:` block (`max:` required,
depth 1); a loop in `cleanup:` runs over the call's resolved arguments, `$params.*`
or the call's outputs.

**Registration.** A `call:` to a flow with `cleanup:` is *entered* when its
first leaf step is dispatched, including a step inside a `for_each:` body, so a
flow whose body starts with (or is) a `for_each:` registers when the loop's first
body step runs. A loop that dispatches nothing (an empty array, or every body
step gated off by `if:`) has not entered the call and registers nothing. The
cleanup is registered once per call, on the enclosing lifecycle scope: check
`steps:` and check `setup:` register on that check **attempt** (so a retry
registers and unwinds again), criterion `setup:` on the
criterion, and leaf `setup:` on the leaf. A call gated off by `if:` registers
nothing. A body that fails partway still registers its cleanup, and so does a
check that fails or is inconclusive. A call that is itself inside a
`for_each:` body registers once per iteration, with that iteration's element and
outputs, so the total is bounded by `max:`; a flow that starts with a loop sees,
in its cleanup, the outputs the call had recorded when its scope ended. A flow
with `cleanup:` that calls another such flow registers both. Such a flow may not
be called from `teardown:` or another flow's `cleanup:`; validation rejects it.

**Unwind.** Registered cleanups share one LIFO stack: at scope exit everything
registered since the scope began runs last registered first, before that scope's
own `teardown:`. Every
step of every registered cleanup is attempted; a failure does not stop the
drain. Each cleanup opens fresh browser contexts from the seed its call resolved
(§10.3.4; a call-site `session:` carries over).

**Interruption.** The cleanups sit on the same stack an interrupted run drains
for `teardown:` (process cleanup, [owned processes](owned-processes.md)): on
SIGINT/SIGTERM or an engine error each pending flow cleanup runs, last first,
under the session and policy it was registered with. The drain applies to runs
that own processes. A cleanup drained
this way sees the run's `$setup` outputs but not the body outputs of the
interrupted block, which were never recorded; a step that needs them fails and
is reported like any cleanup failure.

**`--keep-env`.** Check- and criterion-scope flow cleanups run, as those
scopes' `teardown:` does; only cleanups registered by the **leaf** `setup:` are
skipped, together with leaf `teardown:`, in both the normal and the interrupted
drain. Nothing else is skipped.

**Policy.** A flow's `cleanup:` is `required` by default; set
`cleanup_policy: diagnostic_only` when its cleanup should remain visible without
changing the effective run gate. The policy applies only to that flow's
`cleanup:`; `setup:` steps and leaf, criterion and check `teardown:` keep their
existing non-gating behavior. Cleanup actions do not change the registering
check's body verdict. Under `required`, a cleanup failure changes the effective
run gate to `fail`, at any scope, while preserving the check and criterion body
judgments. A failure is a step execution error, timeout, step-local
runtime/dispatch error, or a non-passing implicit judgment from a judging
action, including a false `satisfied == true` condition or a missing required
judging output. A returned observation is data: a non-zero `exit_code` from
`cli/invoke` or an HTTP 500 response from `api/call` does not by itself fail
cleanup. To judge an HTTP cleanup result, use `api/poll` with `method: GET` and
`until: {status: 200}`.

| Event | Check/body result | Effective run gate |
| --- | --- | --- |
| A body step or `setup:` step fails before the cleanup is registered | `inconclusive` with the specific cause | Body aggregation applies |
| A cleanup step fails under `required` | Body check and criterion verdicts are unchanged | `fail`, even when the body passes or is inconclusive |
| A cleanup step fails under `diagnostic_only` | Body check and criterion verdicts are unchanged | Unchanged; failure remains diagnostic evidence |
| The check fails or is inconclusive | Every registered cleanup still runs | Body aggregation applies unless a required cleanup fails |

Required cleanup failures from every retry attempt are retained, so a later
passing body cannot erase an earlier required cleanup failure; this does not
change retry eligibility. Draining continues and independent checks are still
reported after a required failure; an engine error still fails execution and
preserves available evidence. The cleanup's lifecycle evidence and its folded
`RunSummary.lifecycle` block record `cleanup_policy`; this fold is a report
projection, while the run gate uses retained cleanup-failure records, which carry
`required` (defaulting to `false` when old summaries are read and for non-flow
cleanup). Older lifecycle evidence without the policy field remains unknown.
Lifecycle step evidence separates execution from judgment: a judging cleanup
action that executes successfully but returns `satisfied: false` retains
`outcome: ok` and records `judgment: fail`. `SetupStepFinished` and the folded
`LifecycleStep` (including normalized lifecycle events) carry optional
`judgment` of type `VerdictState`; lifecycle failure and `failing_step` account
for either an execution failure or failed judgment. Missing judgment on old
evidence remains unknown.

This page-free example deliberately names a nonexistent cleanup executable,
which produces an execution error rather than a non-zero exit-code observation.
The check body passes, but required cleanup fails, so the effective run gate is
`fail`, `body_verdict` is `pass`, and the CLI exits nonzero:

```yaml
verification: Required flow cleanup
flows:
  resource:
    steps:
      - uses: cli/invoke
        with: {command: [sh, -c, "true"]}
    cleanup:
      - id: release
        uses: cli/invoke
        with: {command: [duhem-intentionally-nonexistent-cleanup-command]}
criteria:
  - id: CLEANUP
    description: Required resource cleanup must succeed before acceptance.
    checks:
      - id: CLEANUP.1
        setup:
          - call: resource
        steps:
          - id: body
            uses: cli/invoke
            with: {command: [sh, -c, "true"]}
        assertions:
          - $steps.body.outputs.exit_code == 0
```

For the diagnostic control, add `cleanup_policy: diagnostic_only` under
`flows.resource`. The same cleanup failure remains visible as diagnostic
evidence, while the passing body leaves the run gate `pass`.

**Evidence and report.** Each registered cleanup runs as its own teardown
lifecycle block at the registering scope. Its `setup_started` evidence carries
`registered_by` (flow name and call id) beside the scope and `cleanup_policy`;
the folded `RunSummary.lifecycle` block carries the same `registered_by`. The
resolved hook chain lists every registered cleanup at its scope's exit, naming
the registration site (for example `flow scratch_file cleanup (call tmp,
registered in check AC-1.1)`), and marks one that did not run. The pretty
reporter and the dashboard lifecycle views show the registering flow and call, so the implicit
registration is visible in the report.

The failing controls are the example above: a nonexistent cleanup command gives
`body_verdict: pass`, an effective gate of `fail` and a nonzero CLI exit under
the default policy; adding `cleanup_policy: diagnostic_only` to the flow leaves
the gate `pass` with the failure visible. Worked example:
`verifications/flow-cleanup-example/duhem.yml`; controls:
`crates/duhem-cli/tests/fixtures/cleanup/flow_required.yml` and
`flow_diagnostic.yml`.

### 10.3.6 Criterion and check lifecycle (`setup:`/`teardown:`)

A `Criterion` and a `Check` may each carry their own `setup:`/`teardown:`
pair — symmetric with leaf `setup:`/`teardown:` (§10.3, §10.3.4) and no new
concept: the same `Vec<Step>` shape, the same non-judging semantics, the
same value-based `if:` support (§10.3.3 Tier 1), and the same direct
`call:` support (§10.3.4). Criterion `setup:` runs
once per shard that needs that criterion, before its checks; check `setup:` runs before that
check's own `steps:` (and, like flow cleanups, on every retry attempt). Each shard needs its own environment so its lifecycle is isolated; sharing one mutable environment waits for #410's leases.

```yaml
verification: Criterion and check lifecycle hooks
criteria:
  - id: AC-1
    description: Every check shares a scratch directory; each gets its own marker.
    setup:                             # runs once before AC-1's checks
      - uses: cli/invoke
        with: { command: [mkdir, -p, /tmp/scratch] }
    teardown:                          # runs once after AC-1's checks
      - uses: cli/invoke
        with: { command: [rmdir, /tmp/scratch] }
    checks:
      - id: AC-1.1
        setup:                         # runs before AC-1.1's own steps
          - uses: cli/invoke
            with: { command: [touch, /tmp/scratch/marker] }
        teardown:                      # runs after AC-1.1's own steps
          - uses: cli/invoke
            with: { command: [rm, -f, /tmp/scratch/marker] }
        steps:
          - id: inspect
            uses: cli/invoke
            with: { command: [test, -f, /tmp/scratch/marker] }
        assertions:
          - $steps.inspect.outputs.exit_code == 0
```

Full execution order, outermost first:

```
provision.up: → leaf setup: → criterion setup: → check setup: → check steps
                  (a flow with cleanup: registers its cleanup when called) ↓
provision.down: ← leaf teardown: ← criterion teardown: ← check teardown: ← [registered flow cleanups, last first] ←
```

**Retry timing differs by level, deliberately.** Check-level
`setup:`/`teardown:` re-runs on every retry attempt of that check —
same contract as flow cleanups (§10.3.5): a retry re-establishes the
check's own preconditions, so its hooks must be idempotent, just like
leaf-level cleanup (§10.3.4). Criterion-level `setup:`/`teardown:` runs
once per criterion, outside any check's retry loop: re-running it per
attempt would re-execute (or tear down) state every check in that
criterion shares, disturbing siblings that aren't retrying. Both
follow from the same rule — a level's hooks bracket exactly the scope
that level owns, no more — rather than being two independent design
choices.

Teardown unwinds in the exact reverse of setup. A level's `teardown:`
runs whenever it is declared and that level was entered — including
when the check failed, when that same level's `setup:` aborted
partway through, and when `setup:` is empty or dispatched no action at
all (§10.3.4's rule, applied at every level). Per-step `if:` on a
teardown step still applies; cleanup that assumes `setup:` created
something must guard itself with `if:`. A criterion `setup:` failure
makes every one of that criterion's checks `inconclusive` with the
triggering cause — none of them run, and no check-level `setup:` fires
for them, but the criterion's own `teardown:` still does. A check
`setup:` failure makes only that check `inconclusive`; its
`steps:` do not run, but the check's own `teardown:` still does. A
`teardown:` failure at either level is evidence-only and never changes
a verdict.

> **Alignment note (2026-09-23, #543/#547 — teardown no longer paired
> with setup).** This section previously required a same-level
> `setup:` to have dispatched an action before its `teardown:` would
> run. The design review of #543 removed that pairing at every level
> (leaf, criterion, check); see §10.3.4's Alignment note for the
> rationale.

`if:` value expressions on a nested `setup:`/`teardown:` step resolve
against declared inputs, `$runtime`, `$pages`, and every lifecycle step
already in scope when that step runs: leaf `setup:`, then this
criterion's own `setup:` (visible to the criterion's `teardown:` and to
every check's `setup:`), then this check's own `setup:` (visible to the
check's `teardown:`). Because every lifecycle level publishes
into the same run-scoped `$setup.<id>` namespace (§10.3), a nested
lifecycle step's `id` may not collide with an id already open in an outer
scope — validation rejects it.

**Setup-output visibility.** Ordinary `$setup.*` references in a check body
remain leaf-only. #579 additionally exposes process action outputs from
criterion- and check-level setup through `$setup.*`. Other own-scope
setup references are validation errors with a location. Session declarations
are resolved before their own setup runs and may additionally consume
**enclosing** setup outputs: criterion sessions may read leaf setup, and check
sessions may read leaf and criterion setup. Lifecycle blocks retain the nested
output visibility above; outputs are restored when leaving a scope and on
retry, so siblings never supply a seed accidentally. Flow cleanups read their
call's body outputs as `$steps.*`.

Check and criterion lifecycle contexts re-seed from their scope's nearest
session. To preserve signed-out behavior under an authenticated parent,
declare `session: ~` on the criterion or check. Named-session cleanup must
re-establish page navigation and any state that was only in the body context.

**Lookup surface.** With this, a check's effective setup can come from up
to four declaration sites plus flow cleanups. Every block that starts is folded
into `RunSummary.lifecycle` with its ordered scope path, phase, status,
timestamps, steps, flow provenance, and failing-step position. Scope paths
are open `{kind, id}` segment lists rather than a fixed-depth enum, so a new
scope does not require reporter changes. The default reporter shows the
recorded chain beside every non-passing check, marks declared entries that
did not run, and always shows a failed lifecycle block. Pretty groups all
blocks by their recorded path; JUnit emits failed setup and required-cleanup blocks as test cases, retains diagnostic cleanup as evidence, and
passing blocks in `system-out`. The dashboard shows leaf/criterion blocks
on the run page and check setup before check steps and teardown
after them. Leaf, criterion, and check teardown failures remain
diagnostic-only; required flow `cleanup:` failures use the separate cleanup gate in §10.3.5. Diagnostic capture remains evidence-only (§7.7). The
compatibility `cleanup` field remains.

### 10.4 Root manifest (`duhem.yml`)

The root manifest is a single canonical file at the project root that aggregates Verification Definitions and provides shared configuration.

#### Distributed runs

CI starts the machines and owns the merge gate: a failed or missing shard fails the pipeline. Every machine runs the same `duhem run` and computes its own share. The Duhem server receives completed run trees, groups shards, re-judges from their events, and serves the combined view; it never assigns work. Thus a server outage cannot change a shard's verdict, exit code, local record, or CI gate.

A shard is identified as `k/n` (one-based `k`) and each machine in the same CI invocation shares a run ID. Unless flags override them, `duhem run` detects shard identity from these CI variables (indexes are normalized to one-based `k`; the run identity includes the job or step so two parallel jobs in one pipeline never share a parent):

| CI | Shard index | Shard count | Shared run identity |
| --- | --- | --- | --- |
| GitLab CI | `CI_NODE_INDEX` (1-based) | `CI_NODE_TOTAL` | `CI_PIPELINE_ID` + `CI_JOB_NAME` without its ` k/n` suffix |
| Buildkite | `BUILDKITE_PARALLEL_JOB` (0-based) | `BUILDKITE_PARALLEL_JOB_COUNT` | `BUILDKITE_BUILD_ID` + `BUILDKITE_STEP_ID` |
| CircleCI | `CIRCLE_NODE_INDEX` (0-based) | `CIRCLE_NODE_TOTAL` | `CIRCLE_WORKFLOW_ID` + `CIRCLE_JOB` |

GitHub Actions exposes `strategy.job-index` and `strategy.job-total` as workflow contexts rather than environment variables. Its documented recipe maps these contexts and a shared workflow run ID/attempt to `DUHEM_SHARD` and `DUHEM_RUN_ID`. The CI-neutral inputs are `DUHEM_SHARD=k/n` and `DUHEM_RUN_ID`, equivalently `--shard` and `--run-id`; explicit flags take precedence over generic variables, which take precedence over CI detection. The detected source is recorded. With no shard information, behavior is unchanged, and these generic inputs also allow local reproduction of a single shard.

The deterministic partition uses the selected leaves, criteria, and native runs (#649) as units. A criterion is the smallest unit: its checks and `setup:` remain together. Every shard computes the same partition from the manifest digest, selection, and shard count `n`, without coordination. Shards are disjoint and together cover the selection. Each shard runs the enclosing lifecycle its units need, including `provision`, leaf `setup:`/`teardown:`, and cleanups; see §10.3.6.

This reuses the run lineage model: one logical parent run, with child runs and verdict aggregation through `RunSetSummary`. The shared run ID identifies the parent and is permitted for manifest runs when sharding. Each shard records `origin: shard`, its `shard: k/n`, manifest digest, and expected partition so reports show what was planned.

```yaml
# duhem.yml at project root
manifest_version: 1

defaults:
  profile: staging            # default profile for runs
  timeout: 30s                # default per-step timeout
  max_wait: 60s               # ui/wait duration ceiling (default: 60s)
  viewport:                   # headless browser CSS pixels (default: 1280x720)
    width: 1440
    height: 900
  inconclusive_policy: block  # block | warn | pass
  retry:
    max: 1
    backoff: exponential

provision:                  # optional — one shared environment for the whole suite (§10.3.1)
  up: ./scripts/up.sh         #   provisioned once before the first leaf, torn down after the last
  down: ./scripts/down.sh
  ready:
    http:
      url: http://localhost:3000/healthz
      timeout: 60s

inputs:                       # declarations for names leaves inherit
  db_password:
    type: string
    env: DATABASE_PASSWORD
    secret: true
  base_url:
    type: string

pages:                        # named locators, shared by leaves
  login:
    password: { role: textbox, name: Password }
    username: { role: textbox, name: Username }
    submit: { role: button, name: Sign In }
    welcome: { role: heading, name: Welcome }

flows:                        # reusable parameterized step sequences
  sign_in:
    description: Sign in with supplied credentials
    params:
      password: { type: string, secret: true }
      user: { type: string }
    steps:
      - uses: ui/type
        with: { locator: $pages.login.username, text: $params.user }
      - uses: ui/type
        with: { locator: $pages.login.password, text: $params.password }
      - id: landed
        uses: ui/assert-element
        with: { locator: $pages.login.welcome, expected: visible }
    outputs:
      signed_in: $steps.landed.outputs.satisfied

verifications:
  - features/create-workspace/verification.yml
  - features/login/verification.yml
  - features/billing/*.yml          # glob supported
  - "verifications/**/*.yml"        # recursive glob

includes:                           # composition: shared config from other files
  - .duhem.shared.yml               # team-shared defaults
  - .duhem.local.yml                # gitignored, per-developer overrides

profiles:                       # named configuration profiles
  staging:
    base_url: https://staging.example.com
    db_password: staging-secret      # value for the declaration above
  prod:
    base_url: https://example.com
    db_password: prod-secret
```

Headless runs choose the first defined viewport from `duhem run
--viewport WIDTHxHEIGHT`, `defaults.viewport`, the selected Playwright device
descriptor, and the 1280×720 compatibility default. Headed Chromium runs ignore the fixed
dimensions, start maximized, and use Playwright's `viewport: null` so page
layout follows and reflows with the real window. Their screenshots therefore
depend on the operator's monitor, which is appropriate for interactive
debugging but not reproducible evidence. Every browser-backed run records the
effective fixed dimensions or the headed window-tracking mode in its
`run_started` evidence header. Its `browser` object records the launched engine
and version, descriptor name, and initial viewport, DPR, mobile and touch settings.
Page-free and legacy runs omit browser metadata.

`duhem run --browser-engine chromium|webkit` defaults to Chromium. Use
`--browser-device "iPhone 13"` with `--browser-engine webkit` for a fresh mobile
context using the bundled Playwright device catalog. A descriptor must match the
chosen engine and supplies its user agent, device scale, touch and mobile settings
to each new context. WebKit and device descriptors require headless mode. Provision
WebKit with `duhem browser install --engine webkit` and add `--with-deps` for system
libraries. WebKit requires the pinned Playwright browser build. The Chromium
executable, channel, launch args and discovery settings apply only to Chromium.

Leaves consume suite inputs by declaring `inputs: { base_url: { inherit: true }, db_password: { inherit: true, secret: true } }`. Values resolve from `--inputs` → selected `profiles:` entry → the manifest declaration's process `env:` → its `default:`, and the manifest declaration's `type` is enforced. `inherit: true` rejects a leaf-local `type:` or `default:`. A manifest input not inherited by any leaf produces an authoring warning, not an error. `secret: true` still cannot be combined with `default:`.

**Catalog imports from independently runnable scopes (#379).** A manifest
may use `includes: [{catalog: .duhem/shared.yml}]` to import only `pages:` and
`flows:` from a shared file. The anchor is the repository root: the nearest
ancestor directory of the invoked root manifest containing `.git`, whether
a directory or a file for worktrees. If none is found, the invoked root's
own directory is the anchor. Adding, moving or deleting other manifests
does not affect it. No configuration, provisioning, or verification entries
from other manifests are loaded.
All catalog imports, including those in nested ordinary includes, use this
same anchor. The catalog file accepts only `pages:` and `flows:`; other
keys, including `includes:`, are errors. Paths must be relative, contain no
`..`, and resolve inside the anchor even through symlinks. Missing files
are errors. Existing string includes remain relative to their declaring
file with their existing absolute-path and parent-traversal refusals.
Catalogs fill absent keys in include order under the existing root-wins
rules; leaf-local entries still win. A catalog import counts as one include
level toward the existing depth-three limit and cannot import further files.
See the [worked example](../verifications/catalog-includes-example/README.md).

`pages:` is a two-level catalog (`page → element → locator`) with no
intervening `locators:` key. It may be declared by the root, an
`includes:` fragment, or a leaf; include composition is root-wins by
page and element, then the leaf-local entry wins. Locator bodies remain
untyped at the schema layer because the consuming action owns their
contract. A step uses one as `locator: $pages.login.submit`. Catalog
entries can be parameterized without exposing their strategy key:
`$pages.chat.history_item($inputs.index)` fills unescaped `{}`
placeholders positionally across the entry's string values, then splices
the whole locator map. Arguments are ordinary call-site expressions and
must match the entry's static placeholder count; `{{` / `}}` produce
literal braces. Filling happens before authored `$inputs.*` references in
the entry resolve, but inserted argument text is never re-scanned as an
expression. A bare reference to an entry containing `{}` is therefore an
arity error at validation, not a selector with a literal placeholder.
Entries may otherwise contain `$inputs.*` (for example a row-scoped
locator); every leaf receiving that entry must declare those inputs.
Validation checks input closure, placeholder grammar and arity, and
dangling catalog references offline.
`duhem resolve --provenance` lists the composed entries and their
winning source files.

In a named-sessions check, `call: <flow>` accepts `session: <name>`. Expansion
fills only undeclared inner browser selectors; explicit inner selectors win,
including on nested calls. Scalar/session-less checks reject call selectors.

`flows:` is a catalog of named action sequences, declared on a root,
an `includes:` fragment, or a leaf and merged by flow name under the
same root-wins / leaf-local-wins rule. Each flow accepts an optional
human-facing `description:`, typed `params:`, ordered `steps:`, and an
`outputs:` map. A check invokes one with
`call: <flow-name>`, an optional `description:`, an `id:`, and a
`with:` map matching the flow's typed `params:`. `call:` is distinct
from `uses:` so a flow cannot shadow or masquerade as a closed-catalog
action. Exactly one of the two keys is valid on a step (or `steps:`, a
group, §10.3.3). A lifecycle step — leaf/criterion/check
`setup:`/`teardown:` — accepts
the same `call:` form directly, with the same
`params:`/`with:` validation (§10.3.4/§10.3.5/§10.3.6); it is not
limited to a `for_each:` step's body (§10.3.3).

The loader expands every call into ordinary action steps before the
runtime sees the definition. Parameters replace `$params.*`, inner ids
are namespaced per invocation, and a flow's `outputs:` map is the whole
caller-visible interface, projected onto the caller's own accessor: in
a check, `$steps.<call-id>.outputs.<declared-name>`; in a lifecycle
block, `$setup.<call-id>.outputs.<declared-name>` — never `$steps.*`, which a lifecycle block does not resolve (§10.7).
Inner ids cannot be referenced by the caller. A `secret: true` param
joins the same evidence-masking boundary as a secret input, on the
lifecycle path as well as the check path. Flows may call other flows;
cycles and chains deeper than the include-depth limit are offline
validation errors.

A flow may also declare `cleanup:` (§10.3.5), registered on the enclosing
scope when a call is entered and unwound LIFO at that scope's exit.

Flow bodies are hygienic. Step `with:` values may reference only
`$params.*` and `$pages.*`; a `$inputs.*` or `$steps.*` dependency in
the body is rejected with the flow name. The intentional exception is
the flow's own `outputs:` map, whose `$steps.*` reference selects an
inner action output to expose. This keeps a flow portable between
suites instead of coupling it to caller input or step names.

Expansion does not collapse evidence. Every executed inner action emits
its normal step events plus a `flow` origin (`name`, invocation id,
inner index). The recorded definition snapshot is the composed Verification
Definition, not an expanded rewrite; the dashboard joins through flow origin
when present, groups those steps under the invocation, and retains its index
join for older/non-flow traces. `duhem resolve --provenance` prints the flat
expansion and its origins for offline debugging.

The root manifest is canonical: Duhem auto-discovers `duhem.yml` (or `.duhem.yml`) at the project root or its ancestors. A bare `duhem run` starts that walk at the current directory and runs the whole resolved manifest. An explicit directory, such as `duhem run verifications/admin/`, starts the same walk at that directory and runs only the manifest-resolved entries beneath it (including entries reached recursively by a glob); a nearer manifest inside the directory wins. The directory is a filter over the resolved entry set, not a manifest-less collection, so manifest `defaults:`, `inputs:`, `profiles:`, `pages:`, and `flows:` retain exactly the same meaning. A directory matching no resolved entries is an error, as is reaching the `.git` boundary without a manifest. Users can override discovery with `duhem run -f path/to/manifest.yml`.

If no root manifest is present, Duhem still works on individual Verification Definition files passed directly.

### 10.5 Action types

Verification Definitions invoke pre-defined action types via `uses:`. Each action defines a typed `with:` schema (its internal `With` struct) and named outputs; the dispatch boundary itself is untyped YAML that the action downcasts inside `invoke`. The v1 catalog is **closed** (`crates/duhem-actions`); catalog-aware validation rejects a `uses:` that names an unregistered action before execution, and the runtime still records it as an inconclusive missing observation if reached without pre-flight validation. Reusable flow invocations use the separate `call:` key (§10.4) and are expanded before dispatch, so they do not widen this catalog.

#### Implemented (v1)

**UI actions** (Playwright primitives)

- `ui/navigate` — go to a URL
- `ui/observe-console` — collect page errors and console messages in a step-anchored window
- `ui/back` — move one entry back through the page's real browser history (`page.goBack`); same waiting, outputs and no-entry contract as `ui/forward`.
- `ui/forward` — move one entry forward through the page's real browser history (`page.goForward`), waiting for `load` (optional `timeout:`). Outputs `from_url`, `url` and `navigated`: `navigated` is `true` when the browser moved to another entry, including same-document (hash/`pushState`) entries, and `false` with `url == from_url` when no entry exists in that direction (the browser's initial blank page is not an entry the check visited). A missing entry is not an error and never triggers a direct navigation; an in-flight navigation that exceeds the timeout is a `timeout` outcome.
- `ui/click` — click an element (role-based locators preferred)
- `ui/type` — type into an input
- `ui/select` — select an option
- `ui/press` — press a key or `+` chord (Playwright key names), on a located element or on the focused element
- `ui/focus` — programmatically focus an element (`element.focus()`, not a user gesture)
- `ui/assert-element` — judge existence/visibility/focus with `expected:` (`exists`, `not_exists`, `visible`, `hidden`, `focused`, `not_focused`), or directly judge an extracted field with `expect: { field: checked, equals: true }`
- `ui/extract` — non-judging extraction of an attribute, live DOM property, rendered `innerText`, bounding rect, text geometry, or computed style; exposes `value`, `found`, `count`, and (with `all: true`) DOM-ordered `values`
- `ui/assert-url` — observe URL state
- `ui/capture-session` — capture cookies/local storage as a secret state value for later checks
- `ui/emulate` — set the check's own viewport (`viewport: { width, height }`, positive integer CSS px, same rule as `defaults.viewport`) and/or `color_scheme: light | dark | no-preference`; at least one is required. It applies `page.setViewportSize` / `page.emulateMedia` to the check's page for later steps. Outputs `viewport` (`{ width, height }`) and `color_scheme` are read back from the page (`innerWidth/innerHeight`, `prefers-color-scheme` media queries), not echoed from `with:`, so Chromium reports `no-preference` as `light`. Every check and retry attempt opens a fresh context with the run viewport and host-default color scheme, so emulation never leaks into siblings or retries. Headed runs have no fixed viewport; rely on the read-back output there.
- `ui/measure-safe-area` — observe the current top-level page. `native` contains
  `supported` and the four CSS-pixel insets `top`, `right`, `bottom` and `left`.
  Unsupported values are null. A supported inset may be zero. The action also
  returns `browser` context settings plus the page-reported `coarse_pointer`,
  `max_touch_points` and media color scheme, `layout_viewport` dimensions
  and scroll offsets, and `visual_viewport` dimensions, offsets and scale when
  available. Name up to 16 `samples` with `{ locator, field }`. Each locator must
  identify one top-level element. The `field` selects `rect`, `padding_bottom` or
  `text_geometry`. Each sample has a `value` and `bottom_clearance` in CSS pixels.
  For text this is the smallest measured fragment clearance, with all fragment
  gaps in `fragment_bottom_clearances`.
  To sample an app's CSS hook, pass `override: { scope, property, px }`. Scope
  identifies one top-level element and `property` names an existing, unescaped
  custom property. `px` accepts finite numbers from 0 to 256. The action reads
  native insets first, applies the override for sampling, and restores the prior
  inline value and priority. Failed restoration retires the context and makes the
  observation unusable. `override` records `requested_px`, the computed value
  `computed` and its numeric `computed_px` if it resolves to a pixel value.
  Synthetic values measure app layout under a controlled inset. Installed Safari
  and OS gestures require separate device evidence.
- `ui/wait` — wait for a fixed `duration` (`TimeoutSpec`, e.g. `500ms` or `2s`) without requiring a browser page. Prefer `ui/assert-element` with `timeout:`; fixed waits are a debugging and transitional-authoring escape hatch with a 60-second default ceiling that root-manifest `defaults.max_wait` may raise or lower.

`ui/extract` selects exactly one source from `field:`, `attribute:`, `property:`,
`text: true`, or `style:`. Attributes describe markup and return `null` when absent; properties
describe live state. Text uses `innerText`, so hidden content is omitted and rendered
whitespace rules apply. `field:` is a closed lookup, never a heuristic:

| `field:` | source |
| --- | --- |
| `checked`, `value`, `disabled` | DOM property |
| `text` | `innerText` |
| `rect` | bounding rect object (see below) |
| `text_geometry` | rendered text geometry object (see below) |
| `href`, `class`, `id`, `title`, `alt` | HTML attribute |
| `aria-*`, `data-*` | HTML attribute |

Any other `field:` is invalid and must use explicit `attribute:` or `property:`
intent. Single mode defaults to zero matches producing `found: false`, `value: null`,
`count: 0`; one match produces its value; multiple matches are an ambiguity error.
With `all: true`, `values` contains every value in DOM order and an empty match is
`values: []`, `count: 0`. Property booleans remain booleans. The action emits no
`satisfied`, so extraction errors are inconclusive. `secret_outputs: [value]` masks a
sensitive scalar observation. For a sensitive geometry label, use
`secret_outputs: [value.text]`. `ui/assert-element` accepts the other sources inside
`expect:` with `equals:` for direct implicit judgment. `text_geometry` is available
through `ui/extract` for check-level assertions.

`ui/observe-console` requires `window: { from_step, edge, duration }` with
the same inclusive session-clock window and anchor rules as `api/observe`.
It returns separate ordered `page_errors` and `console` records, counts for
each and `console_error_count`. Console levels are facts, not verdicts.
Assert `complete == true` before treating zero counts as absence; overflow
sets `truncated` and makes `complete` false. Registered secrets are masked.

**Rendered text geometry (#747).** `field: text_geometry` returns
`{text, fragments, line_count, fully_visible}`. `text` is the same `innerText`
used by `field: text`. `fragments` are the uncut
`{x, y, width, height}` rects of non-whitespace DOM text ranges, in DOM order
and in CSS px relative to the target's own document viewport. A range may
produce multiple rects. `line_count` groups overlapping vertical text bands,
including across mixed inline descendants, and uses an explicit line-height
to trim bands that extend beyond it. Layouts with overlapping line bands or
disjoint text bands on the same line cannot always be distinguished.

`fully_visible` requires a nonempty observation. It checks text ranges against
the target document viewport and rectangular ancestor clipping, including
overflow and ellipsis. Fixed and absolute text follows its containing block
when applying ancestor overflow clips. Overflow above a containing block
established by CSS containment or effects such as `will-change: transform`
can differ across browsers. The measurement reports unsupported when this
overflow could clip the text. Line-clamp detection uses the clipped box
height. An explicit height that leaves room for text beyond the clamp can
make hidden text appear visible to this measurement. Empty content and text
suppressed by visibility, display or zero opacity cannot establish visibility.
The measurement covers horizontal rectangular HTML layout. When geometry
falls outside that contract (for example, rotated text or rounded clipping),
the value includes an `unsupported` reason and `fully_visible: false`.
Targets inside a shadow tree are unsupported. The measurement walks
light-DOM text and cannot discover the contents of a closed shadow root
from its host. The observation does not measure overlapping elements,
contrast, glyph shapes, generated text or the accessibility tree. A framed
result describes the frame's viewport, independent of where the frame is
placed in its parent.

For route alignment, use independently obtained route pairs in a bounded,
depth-one `for_each:`. Navigate and assert readiness for both pages in the
same check iteration. Compare like-for-like coordinates at the same viewport
width, theme, locale and variant. Cover every relevant pair or use equivalent
per-slot extrema. A single reference route can hide an out-of-tolerance
difference between two other routes. The application provides inventory,
case bindings and an independent check for omissions. See the
[worked text-geometry VD](../verifications/text-geometry-example/duhem.yml).

**Geometry and computed style (#580).** `field: rect` returns
`{ x, y, width, height, top, right, bottom, left, scroll_x, scroll_y }` in CSS px.
The first eight are `getBoundingClientRect()` relative to the element's own document
viewport (the frame viewport for `frame:` targets); `scroll_x` / `scroll_y` are that
document's `scrollX` / `scrollY`, so document coordinates are `x + scroll_x`.
`style: <css-property>` returns `getComputedStyle(el).getPropertyValue(<property>)` as a
string with units, for example `rgb(17, 17, 17)` or `16px`; an empty property name is
invalid, and `style` is exclusive with the other sources. Both sample once at step
execution, with no waiting beyond locator resolution, and honor `all: true` and the
single-match rule. Thresholds live in VD assertions, for example
`$steps.card.outputs.value.width <= 390`. The executed example is
`verifications/geometry-example/duhem.yml`.

**API actions**

- `api/call` — make an HTTP request actively; outputs `status`, `body`, `body_text`, `body_bytes` and `headers`
- `api/observe` — passively observe an HTTP request the UI triggers (network sniffing); outputs `method`, `url`, `status`, `body`, `body_text`, `body_bytes`, `headers`, `request_body` and `request_headers`
- `api/poll` — re-hit an endpoint until a response condition holds or a timeout elapses
- `api/stream` — follow an open-ended SSE / `text/event-stream` from an in-progress source, collecting ordered events until a terminal condition (`until_event` / `max_events` / server close) or the `timeout:` budget; outputs `events` / `event_count` / `last_event` for mechanical assertion

`api/observe` optionally accepts `window: { from_step, edge, duration }` to
collect requests starting in the inclusive window anchored to an earlier step
in the same browser session. `edge` defaults to `start`; `finish` selects its
finish. The positive duration runs on the session clock. `edge` and `duration` must
be literals, and an unrunnable `from_step` (skipped, gated or from another
session) fails the step with an action error. `count` and `requests`
describe matching request starts in sequence order, including pending and failed
requests and separate redirect hops. Assert `complete` before treating an empty
result as absence: it is false if recording began too late or the bounded buffer
was truncated. `truncated` reports buffer overflow. Without a window the legacy
first matching response behavior remains unchanged.

Both response-side actions declare their outputs in the catalog, so `$steps.<id>.outputs.<name>` resolves without an `outputs:` block. `headers` is an object with lower-case names; reach a hyphen-free header by dotted path (`headers.location`). `body_bytes` is an integer: the payload bytes the client returned after content decoding, before UTF-8-lossy or JSON conversion, excluding headers. It is not the `body_text` character count, `Content-Length` or wire size; an empty body is `0`, and a failed body read is an error, never `0`. `api/call` uses `reqwest` with no decompression feature and sends no `Accept-Encoding`, so nothing decodes `Content-Encoding` there; `api/observe` reads Chromium's decoded `response.body()`. The [executed example](../verifications/response-outputs-example/duhem.yml) asserts `status`, `body_bytes` and a header. (#603)

**Database actions**

- `db/query` — execute a read query, capture rows
- `db/observe` — poll a read query until a condition holds or a timeout elapses
- `db/seed` — seed data for setup

**CLI actions**

- `cli/invoke` — run a subprocess command and capture its exit code, stdout, and stderr for assertion

**Owned local processes** (since v0.7.1; #579)

- `process/start` — executable `command`, string-array `args`, optional `cwd`/`env`, optional bounded HTTP/log `ready`; returns run/owner/generation-bound `handle`, `generation`, diagnostic `pid`, and `ready`. No readiness probe means spawned only (`ready: false`).
- `process/inspect` — reads state, exit/signal and bounded masked stdout/stderr logs with cursor, generation and explicit truncation/drop facts.
- `process/stop` — bounded SIGTERM/SIGKILL of the owned Unix group, descendant termination, direct-child reaping and log draining; idempotent exit/stop facts.
- `process/restart` — stop/reap the old generation before reusing its launch/readiness contract; preserve product-owned state and both generations' evidence.

All four are non-judging. Setup spawn/readiness failure makes dependent checks inconclusive with environment-error semantics; body errors retain masked detail and inconclusive missing observations. Ownership follows declaring leaf/criterion/check scope, independently of browser context. Only processes owned by the current check may be stopped/restarted; enclosing handles are inspect-only, and sibling/retry handles are rejected. After authored cleanup, reverse-order process finalizers are always required, including diagnostic-only flow cleanups, retries and observed cancellation; failures block the effective gate while preserving body judgments. Ordinary teardown/provision diagnostics retain their semantics.

Linux/macOS use owned process groups; unsupported platforms reject before spawn. Detached daemons, interactive protocols and port leases are outside the contract. See [exact lifecycle/log/timeout semantics](owned-processes.md) and the [executable HTTP/restart example](../verifications/owned-process-example/duhem.yml). These actions first shipped in v0.7.1; they are not in v0.7.0 or earlier tags.

#### Non-verdict scoring

- `llm/score` — record one rubric score under the required step `id`.

This action is unavailable in setup, teardown, cleanup and
provisioning. Every check still requires a mechanical claim. Score results are
evidence only. Validation rejects any `$steps` expression targeting a score step,
including assertion operands, conditions, iteration sources and action inputs.

Under `with:`, declare the provider (`anthropic` or `openai`), model, rubric,
`observations:` list, and numeric `range: {min, max}` with `min < max`. Use a
whole `$inputs.<name>` reference to a `secret: true` input for `api_key`. If the
key is missing and used only in score steps, the mechanical checks still run.
If a mechanical check also needs the key, the usual input rules apply.

Each observation is a `$steps.<id>.outputs.<name>` path, `{file: path}` for a
UTF-8 file relative to the invocation's working directory, or
`{evidence: sha256}` for a UTF-8 blob referenced by evidence already recorded in
the current run. Duhem sends the rubric, declared bounds and selected
observations to the provider. File paths must stay inside the working directory.

Anthropic uses the Messages API and OpenAI uses Chat Completions. An optional
`base_url` replaces the provider's API base (normally `https://api.anthropic.com/v1`
or `https://api.openai.com/v1`). Each request uses temperature 0 and no retries.
The model must reply with a JSON object containing a numeric `score` inside the
inclusive range and a string `reason`. An invalid response, HTTP failure or
timeout records a missing score with its cause. The evidence records the
provider, reported model, request parameters, prompt hash and raw response when
available. The API key is masked.

#### Planned (Phase 2+ — §14)

Roadmap surfaces that are **not** registered today; a `uses:` naming one fails catalog-aware validation. They are listed here so authors can see the intended direction, not author against them yet.

- `event/wait` — wait for an event on a topic, capture payload
- `event/publish` — publish an event for setup

There is intentionally no standalone `assert` action: a top-level assertion not tied to a step is expressed through the §10.6 assertion forms attached to a check, not a dedicated action type.

### 10.6 Assertion forms

Assertions evaluate to `true`, `false`, or `inconclusive` (e.g., when timeouts hit or referenced state is missing).

- **Boolean expression**: `$steps.X.outputs.Y == 200`
- **Type check**: `type_check: {value: ..., is: <kind>}` — the `is:` catalog is closed at v1: `uuid | string | integer | float | boolean | object | array | null`. (Extending it, e.g. with `email` or `datetime`, is a schema-impacting change.)
- **Pattern match**: `matches: {value: ..., pattern: ...}`
- **Set membership**: `in: {value: ..., set: [...]}`
- **Existence**: `exists: $steps.X.outputs.Y`
- **Cross-step consistency**: `equal: [$steps.A.outputs.X, $steps.B.outputs.X]`

An `inconclusive` result always carries a cause, distinguishing "the check could not be evaluated" from a genuine `false`. The verdict-level catalog is closed at v1 and surfaces as `inconclusive:<cause>` (snake-case wire tokens): `timeout`, `missing_observation`, `environment_error`, `empty_aggregation`. The runtime evaluator tracks finer internal causes (missing input, missing env, missing field, invalid pattern, unknown runtime helper) that coarsen into these verdict-level causes. Its `TypeMismatch` result is the exception: the runtime maps it directly to `fail`, retaining `type_mismatch(lhs, rhs)` in evidence, before inconclusive causes are coarsened (§7.6; #259).

### 10.7 Runtime expressions

A `with:` string whose first non-whitespace character is `$` is always
treated as an expression. It must parse and evaluate successfully; Duhem
never passes a malformed or unresolved `$`-leading value to an action as a
literal string. Literal strings beginning with `$` are unsupported in v1.
String literals inside expressions may use either single (`'…'`) or double
(`"…"`) quotes. Neither form supports escape sequences; use the other quote
form when the string must contain a quote character.

Reference and assertion paths can navigate object keys with `.name` or
`['key']`, and arrays with `[N]`. Bracket keys use single quotes; escape a
quote as `\'` and a backslash as `\\`. Empty keys, other escapes, and
unterminated keys are invalid. For example,
`$steps.r.outputs.headers['content-type']` and
`$steps.r.outputs.items[0]['a-b']` access the named keys. A quoted numeric
key such as `['200']` addresses an object key, never an array index.
The same navigation works on flow parameters during static substitution,
including page-call arguments: `$params.resp['content-type']` and
`$params.items[0]['a-b']`.

The dotted step ID immediately after `$steps` or `$setup` may contain
internal hyphens between identifier characters.
`$steps.page-one-posts.outputs.count` and
`$steps['page-one-posts'].outputs.count` address the same output. Use
quoted bracket keys for hyphens in other positions, such as header names.

Borrowed from Arazzo. References available in expressions:

- `$inputs.<name>` — inputs to the verification run
- `$pages.<page>.<element>` / `$pages.<page>.<element>(args…)` — a named
  locator from the effective manifest/leaf catalog. Valid only as a whole
  `with:` value; the call form fills `{}` placeholders across its string
  values before the map is spliced and authored nested `$inputs.*`
  references resolve. Arity is validated statically; `{{` and `}}` escape
  literal braces.
- `$params.<name>` — a reusable-flow parameter, valid only inside the
  flow body that declares it. The loader substitutes it during static
  expansion; it never reaches runtime evaluation.
- `$steps.<id>.outputs.<name>` — outputs from a prior step (scoped to the declaring check)
- `$setup.<id>.outputs.<name>` — outputs from a run-level `setup:` step (§10.3), read-only from inside any check
- `$env.<name>` — a value from the selected named profile. The `$env` whitelist is **empty by default**. An author opts a key in by declaring it (with a string value) under a manifest `profiles:` entry (§10.4) and selecting that profile with `--profile <name>` (one profile auto-selects); the selected entry's string-valued keys seed the whitelist for that run. There is no process-environment passthrough and no `--env` CLI flag. A reference to a key that isn't whitelisted evaluates to `inconclusive` (it carries a missing-env cause, §10.6), never a parse error.
- `$runtime.uuid()` — a stable per-run UUID / `$runtime.now()` — the run's current time as epoch milliseconds
- `$runtime.format(fmt, args...)` — **pure** string composition: the
  `{}` placeholders in `fmt` are filled, in order, by the remaining
  scalar args (coerced to their string form). The sanctioned way to
  compose a value — e.g. a dynamic URL `$runtime.format("{}/{}",
  $inputs.base, $steps.create.outputs.body.data._id)` — without
  scripting. The placeholder count must equal the substitution-argument
  count; a mismatch is an authoring error that surfaces as `inconclusive`
  (`BadFormat`). `{}` is the only placeholder and has no escape in v1 —
  unlike a parameterized `pages:` entry (§10.6), where `{{` / `}}` do escape,
  because braces there are validated statically rather than passed through. The
  two grammars deliberately differ: giving `format` an escape would change what
  an existing `{{` in a format string means. So
  a literal `{}` cannot be produced by the format string.
- `$runtime.concat(args...)` — join the args' string forms (`format`
  without a template).
- `$runtime.len(x)` — element count of an array / object, or character
  count of a string (`$runtime.len($steps.api.outputs.body.data) == 3`).
- `$runtime.contains(array, value)` — `true` if `array` has an element
  equal to `value` (scalar equality, same `Int`/`Float` promotion as
  `==`). The direct way to assert list membership —
  `$runtime.contains($steps.api.outputs.body.tokens, "t-1")` — instead
  of a `len(...) >= 1` proxy. Incompatible operand shapes are a type
  mismatch (`fail`); elements of an incomparable shape are simply
  not matches.
- `$runtime.any(array, field, value)` — the object-array analogue:
  `true` if `array` has an *object* element whose `field` equals `value`
  (`$runtime.any($steps.api.outputs.body.data, "name", "ws-1")`). A
  non-array first argument or a non-string `field` is a type mismatch
  (`fail`); an element that is not an object, or an object
  missing `field`, is simply not a match (`false`), never an error.
- `$runtime.within(actual, expected, tolerance)` — checks whether the
  absolute difference is at most the tolerance, including the boundary
  (`$runtime.within($steps.a.outputs.value.x, $steps.b.outputs.value.x, 1)`).
  All operands must be finite numbers, and the tolerance must be nonnegative.
  Integer and float inputs follow numeric promotion. Invalid values and
  missing references cannot pass the comparison. Assertion evidence records
  each evaluated argument as `.actual`, `.expected` or `.tolerance` on the
  call's operand key, using the usual evidence redaction.
- `$runtime.matches(value, pattern)` — `true` when `pattern` finds a match **anywhere in** `value`. It is a search, not a full match, so anchor with `^` / `$` where you mean equality (`$runtime.matches($steps.api.outputs.body_text, "^ok$")`); an unanchored pattern standing in for an equality is the classic undiscriminating assertion. Both operands must be strings — anything else is a type mismatch (`fail`), as with the comparison operators — and a `pattern` that fails to compile is `inconclusive` carrying the regex engine's message in evidence `detail`, never a silent `false`.
- `$runtime.lower(s)` / `$runtime.upper(s)` / `$runtime.trim(s)` — case
  and whitespace normalization for robust string comparisons.
- `$runtime.replace(s, from, to)` — literal substring replace.
- `$runtime.default(value, fallback)` — `fallback` when `value` is a
  *missing* reference (absent output / input / env / nested field), for
  optional fields.

The `$runtime` helper catalog is **closed** at v1: the authored helpers
are exactly `uuid`, `now`, `format`, `concat`, `len`, `contains`, `matches`,
`any`, `within`, `lower`, `upper`, `trim`, `replace`, and `default`. The evaluator
additionally recognizes `exists` and `type_check` as internal desugaring
shims behind the §10.6 assertion forms (`exists:`, `type_check:`); these are
not part of the authored `$runtime.<fn>(…)` surface.
An unknown helper, a call with the wrong arity, and a bare
`$runtime.<fn>` reference that omits the call suffix are all validation
errors, rejected before runtime provisioning or action I/O.

All `$runtime` helpers are **pure** functions of their arguments — no
I/O, clock, or randomness — so they preserve the mechanical-judgment and
reproducible-run commitments (§11.2). (`uuid()` and `now()` are fixed per
run, so re-evaluation within a run is stable.) Helpers may compute and
compose values; they never *are* the verdict, which remains the closed
assertion set of §10.6.

### 10.8 Extensibility

User-defined action types are a **Phase 2+ goal** (§14). The v0.1 action catalog is closed (`crates/duhem-actions`) and the dispatch registry is internal — external crates cannot register a new `uses:` today. The target design for a custom action type is a published unit with:

- Name (`<scope>/<name>`, e.g., `acme/stripe-charge-observe`)
- Input schema (JSON Schema for `with:` keys)
- Output schema (named outputs the action produces)
- Implementation (how Duhem invokes it)

Custom actions are intended to follow a marketplace mental model similar to GitHub Actions’ `actions/*`. This anchors the design; none of it is authorable in Phase 1.

## 11. Architecture

### 11.1 Components

The shipped workspace is named in parentheses below (`crates/*`). Components without a crate (the VS Code extension, the Generation Service, and the broader Delivery Layer integrations) are roadmap surfaces, not yet built.

**Authoring Surface**

- CLI for local authoring (`duhem-cli` — `duhem init`, `duhem validate`, `duhem resolve`, `duhem run`, `duhem server`)
- Web UI for browsing past runs, evidence, and verdicts (`duhem-dashboard` — serve + static export, live SSE)
- VS Code extension for inline criterion editing and check preview (roadmap)

**Schema** (`duhem-schema`)

- The Verification Definition wire shape, the expression AST + parser, and the structural validator
- The root manifest (`duhem.yml`) loader and leaf/manifest discrimination (§10.2)
- Static expansion of reusable `flows:` into ordinary action steps,
  with namespaced outputs and flow provenance
- Cross-cutting dependency of the CLI, runtime, and judge; owns `duhem_schema::SCHEMA_VERSION`

**Action Catalog** (`duhem-actions`)

- The built-in `ui/*`, `api/*`, `db/*`, `cli/*`, and `process/*` actions (§10.5) and the `Action` trait they implement
- Closed at v1; the dispatch registry is internal (§10.8)

**Generation Service** (roadmap)

- AI-powered translation of criteria into checks
- Uses Duhem’s structured action-type catalog as constraints
- Outputs YAML, never invoked at run time

**Runtime** (`duhem-runtime`)

- Executes checks against an environment
- Named browser contexts are distinct Playwright `BrowserContext` instances,
  with independent cookies, storage and cache. All declared contexts open before
  the check's first step and close on check exit, including failure; retries
  allocate fresh contexts from the same acquired baselines. Steps remain
  sequential in authored order. This adds no parallel execution or leases
  (epic #410).
- **Provisions the environment**: owns the `provision.up:`/`down:` lifecycle, the `ready:` readiness probe, and the sanitized subprocess env under which operator-supplied scripts run (§9 Stage 3, §10.3.1)
- Produces evidence
- Stateless except for run records

**Judge** (`duhem-judge`)

- Pure deterministic evaluator of assertions over observed state
- No LLM in the verdict
- Open source, auditable

**Evidence Store** (`duhem-evidence`)

> **Alignment note (2026-07-06, #189 — storage posture).** The
> original posture here was "evidence is a file": each run appended
> to a per-run `trace.jsonl` under `.duhem/runs/`, and the dashboard
> (#53) read those files as truth. That posture is superseded (#188):
> **the store is the single source of truth** — a database
> (`SqliteStore` locally, under `$XDG_STATE_HOME/duhem` with a
> per-working-copy path-slug namespace; a hosted Postgres store is
> the #188 commercial layer). The invariants are preserved, restated:
> the runtime (carrying the judge's verdicts) is the store's **sole
> writer**; rows are **insert-only** and a run is sealed by a
> runtime-owned terminal event, independently of any verdict; the
> dashboard is a **read-only lens** (SQLite `mode=ro` —
> enforced by the connection, not by discipline); and **`duhem
> export`** is the portability path — a self-contained bundle (run
> header + wire-format event stream + artifacts) that round-trips
> what the old files carried. The additive trace *wire format* (#10)
> now includes heartbeat and aborted terminal events, and permits a
> verdict-less `run_finished`; it lives in the store's `events` rows
> and in export bundles.

- Append-only run store: the wire-format event stream, derived
  verdict/criteria/check projections, and content-addressed binary
  blobs (screenshots, videos, HAR), one database per working copy
- Expanded flow actions remain individual step events; optional
  `StepStarted.flow` provenance preserves the authored call boundary
- Sole writer: the runtime; the dashboard reads through a read-only
  handle
- Portable via `duhem export` (self-contained per-run bundle)

#### Distributed run aggregation

When `DUHEM_SERVER_URL` (the server base URL) is set, each `duhem run` sends its completed run tree to `<base>/api/ingest` using the existing run-bundle contract (`docs/run-bundle-contract.md`). `DUHEM_SERVER_TOKEN` supplies the bearer token. Bundles are content-hash idempotent, making identical retries safe. The OSS server exposes the ingest endpoint used by the hosted service, so both use one contract. `DUHEM_DASHBOARD_URL`, `DUHEM_HUB_URL`, and `DUHEM_HUB_TOKEN` remain deprecated aliases.

The server creates the logical parent idempotently on first arrival and replays the event stream to recompute child and parent verdicts; it never trusts a shard's supplied summary. The parent remains `pending` until every expected shard arrives. If a shard never arrives or CI ends without it, the parent is `inconclusive` and names the missing units according to the claim-scope rule (#531); missing work never counts as a pass. The server rejects shards with a mismatched manifest digest or shard count under one run ID, and rejects conflicting duplicates. An identical resend is a no-op. It serves the aggregated report, totals, and failure envelope through the existing dashboard and `/failure` endpoints. Any combined commit status is informational; CI's parallel jobs remain the merge gate.

Without a configured server, each shard records locally as today. Its result and the CI gate are unaffected; only the combined view is absent. A future queue mode may let CI-started machines claim units atomically from the server, with fixed partition as fallback; queue mode is not part of this design.


### Report definitions with no recorded run

`duhem coverage verifications --db /path/to/existing/duhem.db --base .` lists each
declared definition and its latest recorded run start, run status, and
verdict. `--format json` emits the same report as JSON. You can also supply
a leaf file or manifest directly. A directory tree discovers conventional
`duhem.yml`, `duhem.yaml`, `.duhem.yml`, or `.duhem.yaml` files; a found
manifest supplies its declared leaves, including globs. Other directories
are searched recursively, excluding `.git`, `node_modules`, and `target`,
without following directory symlinks. An explicit leaf may have any filename.

The supplied store opens read-only and must already exist. `no_recorded_run`
means no matching canonical absolute source path has a run in this store.
It does not claim an invocation never happened elsewhere. For ordinary relative-path runs, pass `--base` with their original invocation
directory (often the repository root). The store key is hashed and cannot
recover that directory safely. The command never guesses the base from
today's cwd. Without `--base`, relative records are counted as unmatched;
both output formats report total and relative unmatched-run counts. Moved
working copies or stores shipped from another machine may still not match.
A timestamp records the latest run start, including incomplete runs, and
does not prove a check body completed. This command reports observations;
missing runs do not fail a gate or change its successful exit code.

### Assertion operand evidence

Explicit `assertions:` record an `assertion_evaluated.operands` map from
visited path/helper labels to resolved JSON values. The values come from
the evaluation that produces the assertion outcome, including short
circuiting; helpers are not evaluated again to produce reporting evidence.
Repeated paths/helpers retain evaluation suffixes rather than overwriting
earlier values. JSON `null` is a resolved value; missing or unevaluated
paths have no entry. A present empty map means no resolved path/helper
values were recorded. Legacy evidence and implicit judgments omit the map.
Registered secrets are masked before storage and live delivery.

Assertions about recovery or cleanup steps that execute after a failure are
retained with `assertion_evaluated.diagnostic: true`. They describe recovery
observations and do not enter the check's judgment, matching the runtime's
existing cleanup exemption (§10.3.2). Replay excludes exactly these marked
outcomes. The optional field defaults to false for older evidence; replay never
infers an exemption from the recorded verdict. This is evidence of the existing
judgment boundary, not a change to assertion aggregation (#683).

The dashboard lists explicit assertions after check steps and before
teardown. Selecting an assertion opens its recorded details, including
assertions correlated with a single step. Legacy reports display their
recorded expression and result without inventing operand values.

**Run Summary & Reporters** (`duhem-summary`, `duhem-reporter-pretty`, `duhem-reporter-junit`)

- `duhem-summary` defines the run-summary types the CLI emits. `RunSummary.totals` carries `total`, `passed`, `failed`, and `inconclusive` check counts; `RunSetSummary.totals` aggregates them across leaves. `total` means checks that executed and emitted a verdict, not checks authored in the Verification Definition, so `--filter` exclusions are absent. Both fields default to all-zero counts when an older summary is deserialized.
- `RunSummary.claim_scope` records the authored and selected populations at criterion/check granularity, plus distinct recorded-outcome counts under `executed`. It is derived from a persisted `claim_scope_declared` event and distinct `check_finished` identities, so retries do not inflate execution counts. Inconclusive precondition outcomes count as recorded outcomes, not as proof that a body passed. `filters` preserves the applied CLI patterns, and `excluded` enumerates `{criterion_id, check_id, reason}` pairs (`check_filter`). A no-filter run still states authored/selected/recorded counts but omits empty provenance/exclusion lists. Older traces/reports omit the optional scope rather than inventing an authored denominator.
- Manifest `RunSetSummary.selection` and each selected leaf's `claim_scope.manifest` retain authored versus selected leaf counts, the requested directory and filter patterns, and excluded `{verification, reason}` entries. Reasons distinguish `directory_selection` and `verification_filter`. A directory target's denominator is the manifest's expanded leaf set before selection; a verification-axis filter cannot silently discard that denominator. A direct leaf-file invocation describes that leaf's own authored contract, not a claim that its ancestor manifest ran. Zero selected required coverage never establishes a complete pass.
- Default/pretty reporters print recorded-versus-authored scope and exclusions alongside the verdict; JUnit emits excluded check pairs as skipped cases with consistent suite counts. The dashboard shows the same counts, patterns and exclusions next to conditional judging-step gating. Scope is observational: it changes neither verdict aggregation nor the meaning of `quiet`. Authored/recorded equality proves only that this document's current claims were not excluded; it does not detect a contract weakened by editing the document itself.
- Optional `RunSummary.verification` identifies the leaf source path recorded in `run_started.verification_path`, using the run-bundle contract's `verification` vocabulary (#544). CLI single-leaf and manifest reports populate it from each run's own evidence header; neither array order nor a non-unique human title is its identity. Older summaries without the field still deserialize and leave it absent. `RunSummary` stays at contract v2 because this is additive.
- `duhem run --reporter json` writes one JSON line. The target's top-level content selects its document shape: a leaf with `criteria:` emits `RunSummary` with `schema_version: "2"`; a manifest with `verifications:` emits `RunSetSummary` with `schema_version: "1"` and one leaf `RunSummary` in each `runs[]` entry. This follows the content-sniffing rule in §10.2, so the filename does not select the shape. The two version fields are independent: a `RunSetSummary` v1 wrapping `RunSummary` v2 is the current contract, not a schema bump. In a manifest result, criterion verdicts and failure details stay inside the leaf summaries, such as `runs[0].criteria` and `runs[0].failures`; the envelope has neither field. `RunSetSummary.totals` is the sum of the totals for every leaf in `runs[]`; `RunSetSummary.run_id` identifies the parent run for the whole manifest execution.
- These minimal reporter examples omit optional claim-scope and lifecycle fields. For a passing one-check leaf, the reporter line has this shape (the run ID and store path vary):

  ```json
  {"schema_version":"2","run_id":"01ARZ3NDEKTSV4RRFFQ69G5FAV","verdict":"pass","criteria":[{"id":"AC-1","verdict":"pass"}],"store":"state/duhem.db","totals":{"total":1,"passed":1,"failed":0,"inconclusive":0},"failures":[]}
  ```

- For a passing two-leaf manifest, the reporter line wraps each leaf summary; the outer totals sum their totals:

  ```json
  {"schema_version":"1","verdict":"pass","totals":{"total":2,"passed":2,"failed":0,"inconclusive":0},"runs":[{"schema_version":"2","run_id":"01ARZ3NDEKTSV4RRFFQ69G5FAV","verdict":"pass","criteria":[{"id":"AC-1","verdict":"pass"}],"store":"state/duhem.db","totals":{"total":1,"passed":1,"failed":0,"inconclusive":0},"failures":[]},{"schema_version":"2","run_id":"01ARZ3NDEKTSV4RRFFQ69G5FAW","verdict":"pass","criteria":[{"id":"AC-1","verdict":"pass"}],"store":"state/duhem.db","totals":{"total":1,"passed":1,"failed":0,"inconclusive":0},"failures":[]}]}
  ```

- `RunSummary.lifecycle` folds every recorded setup, teardown, and fixture block, including successful blocks, into an ordered generic scope path plus status, timing, steps, flow provenance, and failing-step position. It is derived from evidence, not the compatibility cleanup list, and remains outside verdict aggregation.
- The reporters render those summaries for humans (pretty) and CI (JUnit XML); they consume judge output and never produce a verdict, so they sit on the delivery side of the trust boundary (§11.2)

**Delivery Layer**

- GitHub Action integration — the `duhem/run` composite action ships today; GitLab CI is roadmap
- Slack / Linear / email notifications (roadmap)
- Webhooks for custom integrations (roadmap)

### 11.2 Trust Boundary

The critical architectural commitment: **the judge is structurally independent of any AI**. The judge’s input is observed state and frozen check spec; its output is a verdict produced by deterministic evaluation. AI may participate in stages 1, 2 and 3 and may produce score evidence in Stage 4. Validation and runtime keep score evidence outside the judge’s inputs.

This is enforced architecturally — the judge service has no LLM dependency. It can run fully air-gapped from AI infrastructure.

Because Duhem is open-source (Apache-2.0), this commitment is directly auditable — anyone can read the judge's source and confirm it has no LLM dependency. Several reinforcing measures keep that auditability concrete:

- **Open judge source**: `crates/duhem-judge` is open-source. The verdict-computation path can be read end to end; the verdict path has no LLM or HTTP dependency.
- **Documented judge logic**: The decision rules used by the judge are also documented in §10.6 (assertion forms), §10.7 (runtime expressions), and the `crates/duhem-judge` aggregation doc comments, so a verdict can be reasoned about without reading the full source. (Extracting these into a single standalone "judge decision reference" remains a goal.)
- **Reproducible runs**: Every run produces a complete evidence trace. Given identical environment state and a frozen check spec, replays must produce identical verdicts. Determinism is verifiable empirically by customers.
- **Self-hostable judge**: Because the judge is open-source, customers requiring infrastructure isolation can build and run it entirely within their own infrastructure, removing any cloud-trust dependency. `duhem-judge` is a library crate today; a standalone judge binary remains a future packaging step.

**Alignment (#708, 2026-11-23).** Eval tasks need subjective quality scores
alongside mechanical correctness. The user chose to record both in one run and
accepted that a score displayed beside a verdict may be mistaken for a grade.
Reports must label scores as non-verdict evidence. The judge remains deterministic
over structured assertions, and validation prevents assertions or execution gates
from reading score outputs.

#### Duhem is a tool: product Verification Definitions live with the product

**Alignment note (2026-07-11, maintainer decision).** Duhem is a standalone, self-verified package — a tool you point at a codebase, not a repository that hoards every codebase's checks. Verification Definitions that verify a *product* Duhem does not itself ship (product regression suites) therefore live **in that product's own repository**, co-located with the code they exercise. Only Duhem's self-verification VDs stay in `onsager-ai/duhem`. This reframes — and deliberately relaxes — the earlier posture that centralized every VD in Duhem and treated Onsager as a structural trust anchor. Tracked under epic #225.

What the platform must keep true is narrower than "all checks live in one repo":

- **Mechanical judgment is unchanged.** The judge still has no LLM in the verdict; a verdict is deterministic over observed state and a frozen check spec (above). This is the anchor of a trustworthy `pass`, and co-location does not touch it.
- **Duhem's own contract stays consistent and self-verified.** The schema, judge, action catalog, and reference docs are the contract that product-side VDs consume. Duhem's self-verification suite gates that contract; as long as it holds, the tool is trustworthy independent of where any product's VDs live.
- **The dogfood inverts into drift monitoring.** Running each product's real VDs with the current Duhem is how we catch a Duhem change that would break a consumer — a regression in the tool, surfaced continuously as Duhem develops — rather than a seam policing the product.

Lightweight guards remain available where wanted, as review and evidence discipline rather than a structural boundary: a product repo may CODEOWNERS-own its VD path so a check is not silently weakened, and verdicts are still recorded in the hub with `(verifier_repo/sha, target_repo/sha)` provenance (§11.1). There is no longer a special anchor repo; a Duhem-pinned check ref is the documented escalation path if a genuine independent-author scenario ever appears.

### 11.3 Source posture and opening strategy

> **Alignment note (2026-06-29, maintainer decision).** This section was rewritten from a closed-source-first posture to an open-source one. The original plan ("Everything is closed source"; schema OSS deferred to a Phase 2 maturity gate) is superseded: Duhem is now open-source under **Apache-2.0** from its first public release (v0.1.0). The reference implementation — schema, CLI, runtime, judge, dashboard — ships open. The open-core boundary moves to the hosted cloud service (generation, evidence storage, hosted infrastructure, enterprise features) rather than the engine. This is a deliberate strategy change, not a drift; the four "What makes Duhem Duhem" identity commitments are unaffected (closed-source was never one of them). Tracked under epic #143.

Duhem follows an **open-source core, hosted-commercial** strategy (open-core). The engine is open; the managed cloud service is where commercial value is captured.

#### Open source (Apache-2.0)

The reference implementation is open-source under Apache-2.0 from v0.1.0 onward. This includes the schema definition, the CLI, the runtime, the judge, the dashboard, and the in-tree Verification Definitions. Anyone can read, build, run, fork, and self-host the engine without a license key.

Rationale:

- The verifier of AI claims earns trust by being readable. An open judge makes the "no LLM in the verdict" commitment auditable in the code rather than asserted in prose.
- A stable, open schema is more valuable as an open standard than as proprietary IP — it encourages ecosystem tooling, third-party action types, and external auditing. Schema-as-open-spec mirrors successful precedents: OpenAPI, GraphQL, JSON Schema.
- Low-friction adoption: `npx duhem` / `npm i -g duhem` and a GitHub-Releases binary, no signup required.

Public surfaces:

- The full engine source (schema, CLI, runtime, judge, dashboard) under Apache-2.0.
- Schema specification and action-type catalog documented in reference docs.
- Examples, tutorials, and worked Verification Definitions published openly.

#### Hosted cloud (commercial)

The managed service layered on top of the open engine remains a commercial offering. This is where Duhem captures revenue, and it is what funds continued open-source development:

- Generation service (AI-powered criteria → checks authoring)
- Hosted dashboard, evidence storage, and run history with retention
- Enterprise features (SSO, audit, compliance, longer retention)
- Hosted infrastructure and support

Customers who prefer to self-host can run the open engine — including the judge — entirely within their own infrastructure. The hosted tier is a convenience and a richer feature set, not a gate on the core verification capability.

## 12. Integration Surface

### 12.1 GitHub

A GitHub Action: `duhem/run@v1`. Runs verification on a PR; reports status checks. Supports required-checks gating natively.

### 12.2 Other CI

The CLI is the universal integration point. Any CI system that can run a binary can run Duhem.

### 12.3 IDE

VS Code extension provides inline preview of checks generated from criteria, run-from-IDE, and verdict surfacing.

### 12.4 AI Coding Agents

Duhem exposes an MCP server. AI coding agents (Claude Code, Cursor, etc.) can:

- Read the criteria for a feature being implemented
- Run verification on their work in progress
- Read verdicts and adjust implementation
- **Cannot** override verdicts or self-attest pass.

## 13. Pricing Model (Initial)

Pricing reflects the open-core posture: the engine is open-source (Apache-2.0) and self-hostable for free; the hosted tiers below price the managed cloud service (generation, evidence storage, retention, enterprise features) layered on top. The open CLI and a generous hosted free tier together provide the low-friction adoption path.

**Hosted Cloud**: per-seat-per-month, anchored at $30 (validated by Qodo $30, CodeRabbit $24).

**Tiers**:

- **Free**: 1 user, 100 verifications/month, public repos. Goal: zero-friction adoption for individual developers and OSS projects. Free tier is permanent, not a trial.
- **Team**: $30/seat/month, unlimited verifications, private repos, generation service, evidence storage 90 days.
- **Enterprise**: custom pricing. SSO, longer retention, audit features, and support. Customers requiring infrastructure isolation can self-host the open-source (Apache-2.0) engine, including the judge, at no license cost.

The CLI binary is free to download and use across all tiers. It is open-source (Apache-2.0), freely distributable, and requires no license key for offline use against a customer-controlled judge endpoint.

## 14. Roadmap

The active roadmap is product-regression migration under [#575](https://github.com/onsager-ai/duhem/issues/575), driven by Semon's real workload and its [assertion map (#501)](https://github.com/onsager-ai/semon/issues/501). The [migration contract](product-regression-migration.md) defines ownership, the source-pinned capability inventory and qualification. Milestones below express dependencies and acceptance outcomes, not calendar promises or claims that a product has already migrated.

The foundation has shipped: schema, CLI, runtime, mechanical judge, browser/API/database/command actions, evidence, dashboard, composite GitHub Action and co-located product suites. The engine has been open-source under Apache-2.0 since v0.1.0 (§11.3); that is completed work. The released workspace/schema version is **0.8.0** ([tag v0.8.0](https://github.com/onsager-ai/duhem/releases/tag/v0.8.0), commit `1d5a34b0`). v0.6.0 added #567's required-fixture-cleanup contract; v0.7.0 shipped the M1 gate/report contracts; v0.7.1 added owned local processes (#579) and iframe-scoped locators (#568); v0.7.2 added value-based `if:` on check steps (#440); v0.8.0 added the flow-cleanup lifecycle and fixture deprecation (#615/#618), contract-hygiene coverage (#541) and browser observation windows (#603). `duhem_schema::SCHEMA_VERSION` and `CHANGELOG.md` remain authoritative for an exact revision; neither a version cut nor an open milestone proves qualification.

Onsager daily-use (#54) and generation alpha (#52) are explicitly parked while that workload is paused. They are not prerequisites for the current migration. The retired consumer drift lane and old v0.2 product epics do not define the active roadmap.

### M1 — v0.6 trustworthy gate

**Goal:** a required result states what it actually verified and exposes why it passed or failed.

[#531](https://github.com/onsager-ai/duhem/issues/531), [#544](https://github.com/onsager-ai/duhem/issues/544), [#574](https://github.com/onsager-ai/duhem/issues/574), [#546](https://github.com/onsager-ai/duhem/issues/546), [#519](https://github.com/onsager-ai/duhem/issues/519), [#537](https://github.com/onsager-ai/duhem/issues/537), [#538](https://github.com/onsager-ai/duhem/issues/538) and [#545](https://github.com/onsager-ai/duhem/issues/545) are tracked in [milestone M1](https://github.com/onsager-ai/duhem/milestone/1). All are closed, and their producer contracts shipped in v0.7.0. The milestone stays open on its consumer-qualification condition below.

- Distinguish authored, selected, executed, gated and excluded claims. A filtered pass must not imply complete coverage, and a zero-selected required domain must not qualify.
- Attribute results to leaf, check, parameter instance and attempt; preserve every retry and any first-attempt requirement. Report missing execution evidence as absence of a record in the specified store, without claiming an unseen invocation never happened.
- Show assertion expressions, resolved values and evidence with registered-secret masking. Reuse the landed lifecycle ownership/reporting work (#524), rather than hiding cleanup or assertions behind green step rows.
- Reuse the landed JSON leaf/manifest contracts (#535/#576) and required fixture cleanup (#567/#578). Required fixture cleanup failure blocks the effective gate while retaining the body verdict; other cleanup scopes retain their documented diagnostic semantics.
- Correct verdict documentation and lifecycle validation gaps, and carry the public-artifact privacy discipline through the report/tooling work.

The milestone is complete only when the relevant gate-integrity contracts have CI evidence and the selected consumer domain can demonstrate positive and negative controls. Closing the owner issues and releasing v0.7.0 met the first condition. The second was met on 2026-11-11 by the crawlab-pro spider → task domain at Duhem 0.8.0 ([crawlab-pro#395](https://github.com/crawlab-team/crawlab-pro/pull/395), spec crawlab-pro#394): the correct build passed 4/4 checks; a failing task command and a stopped worker each failed only the intended check; a required flow-cleanup failure failed the gate while keeping `body_verdict: pass`; a timeout and a zero-match filter came out inconclusive; a filtered run recorded authored/selected/excluded counts; and the product-owned driver rejected malformed and missing reports. Evidence: runs 42958747327 and 42959426478 (attempts 1–4). Limits: one image tag, one runner type and four repeats; product gate cutover remains crawlab-pro's decision. M1 is complete for that domain; other domains, including Semon, qualify separately.

### M2 — First real-binary pilot

**Goal:** qualify a complete product journey against actual supported binaries and services, including setup, readiness, evidence and cleanup.

[Milestone M2](https://github.com/onsager-ai/duhem/milestone/2) carries the remaining [#543](https://github.com/onsager-ai/duhem/issues/543) nested-group/fixture-to-flow scope. The [owned local-process contract (#579)](https://github.com/onsager-ai/duhem/issues/579) shipped in v0.7.1 and value-based `if:` on check steps ([#440](https://github.com/onsager-ai/duhem/issues/440)) in v0.7.2. Reuse landed session cascade, teardown and flow work; do not rebuild it. The Semon #516 map supplied the Receive/watch/restart cases for #579. Qualify the real-binary consumer at v0.7.1 or later, with product-owned readiness and assertions.

The first qualifying real-binary pilot is crawlab-pro's spider → task journey (2026-11-11, same evidence as M1): a self-provisioning leaf on a real master + worker + Mongo cluster with four independently runnable checks (task persisted via API and Mongo, run claimed by the worker node and finished, marker line in the task log, spider → task link), each creating its own spider and deleting it in flow cleanup. The milestone closes once its remaining #543 scope (#618 Phase 2) lands. The Semon journey below remains that product's later pilot.

For Semon, pilot the complete native-log → Push/Receive → publication and authorized reading → paging → append/restart/recovery/revocation journey described in the migration contract, split into independently runnable checks. Products own criteria, real fixtures, thresholds and CI policy. Helpers expose facts under explicit contracts; the VD keeps the acceptance rule visible. A whole acceptance runner hidden behind `cli/invoke` and `exit_code == 0` does not qualify the journey.

### M3 — Interaction + visual

**Goal:** cover mapped user interactions and deterministic visual acceptance with explicit evidence and reviewed expectations.

[Milestone M3](https://github.com/onsager-ai/duhem/milestone/3) includes iframe scoping [#568](https://github.com/onsager-ai/duhem/issues/568) (the frames gap from #369, shipped in v0.7.1), keyboard/pointer/scroll/focus operations [#580](https://github.com/onsager-ai/duhem/issues/580), request/console/HTTP-response observations [#603](https://github.com/onsager-ai/duhem/issues/603), and the visual comparator draft [#581](https://github.com/onsager-ai/duhem/issues/581). Pin exact contracts through representative consumer assertions before implementing each slice.

Visual judgment needs full-frame/region observations, candidate/reference/diff artifacts, dimensions, declared thresholds, exact reviewed acceptance bindings and source/fixture/browser/font/viewport/theme provenance. Diagnostic screenshots alone are not visual assertions. [#573](https://github.com/onsager-ai/duhem/issues/573) is separate dashboard development tooling, not delivery of this product capability.

Dashboard stat cards show a label, a number and at most one short comparison line in plain words. Do not repeat the number's inputs or show timestamps or time ranges inside cards; show the data time once per page. Keep visible card text to at most three rendered lines at 390 CSS px, and avoid internal terms. Follow the [shared UI aesthetics guidelines](https://github.com/onsager-ai/hayek/blob/main/briefs/2026-12-02-ui-aesthetics-guidelines.md).

### M4 — Performance + concurrency

**Goal:** judge actual performance metrics and recovery behavior while preserving resource isolation.

[Milestone M4](https://github.com/onsager-ai/duhem/milestone/4) includes the metric sampler/comparator draft [#582](https://github.com/onsager-ai/duhem/issues/582) and the lease/hermetic-port subset of [#410](https://github.com/onsager-ai/duhem/issues/410). Samples require declared measurement windows, units, cold/warm state and aggregation; runner-step duration is not a substitute for the product metric. The lease vocabulary decision remains with #410.

Qualify isolated files, ports, databases, credentials and setup-through-cleanup ownership under concurrent recovery workloads. Distributed CI runs use the fixed, deterministic partition and per-shard environments defined in §10.4; the server aggregates results but does not schedule work. Queue-based scheduling remains a future possibility, and shared mutable environments wait for #410's leases. Neither all of #410 nor a Duhem-managed worker pool blocks the first real-binary pilot.

### Qualification sequence

Follow the [#575 migration contract's qualification sequence](product-regression-migration.md#qualification-sequence) for each domain:

1. Complete the product-owned assertion map, including active/deferred/native/historical dispositions, evidence and CI owner.
2. Qualify the selected domain's trustworthy-gate prerequisites (M1), including malformed/missing reports, filtering, skipped work, timeout and required cleanup failure.
3. Pilot the complete real-binary path (M2) with explicit input, fixture, readiness and cleanup ownership.
4. Migrate remaining active behavior by domain, retaining native unit/parser/state-machine/build checks at their appropriate layer.
5. Add interaction and reviewed visual qualification (M3) as mapped assertions require it.
6. Add measured performance and recovery claims (M4), then qualify parallel execution where needed.
7. Before each product CI cutover, compare old/new checks on the same candidate and fixtures, exercise known-good and representative known-bad behavior, reconcile disagreements, and record stability, duration and resource cost. Pin the exact Duhem/schema/action/fixture/browser/measurement environment; remove only duplicate execution after qualification.

Each capability-changing implementation updates the canonical spec, action reference/`describe`, public authoring guidance, executable examples and adoption template. New surface sketches in draft issues are not shipped syntax. Product gate changes remain owned by the product; this roadmap grants no merge, deploy, launch or baseline-acceptance authority.

### Phase 2 — Public alpha and schema stability (long-range)

**Goal**: schema stabilizes; broader external adoption begins.

- Schema breaking-change rate drops; lock down v1.0 contract.
- VS Code extension.
- Broader agent integration (the CLI already exposes an MCP server).
- Public alpha: open signup, generous free tier.
- ~~Schema specification opened under permissive OSS license. Reference judge implementation released.~~ ✅ pulled forward to v0.1.0 (Phase 0): the whole engine — schema, CLI, runtime, and judge — ships open-source under Apache-2.0 from the first public release (epic #143).
- Hosted commercial tier launches (Team plan).

Qualification and external adoption, rather than a paused workload's schedule, determine readiness.

### Phase 3 — Expansion (long-range)

**Goal**: enterprise customers; production-grade reliability.

- Custom action type SDK (community can write actions).
- Action marketplace (alpha).
- Expand visual acceptance beyond the qualified M3 contract.
- Multi-environment management.
- Enterprise service features (SSO, audit and hosted controls); the self-hostable engine remains Apache-2.0 (§11.3).
- Adapter to Arazzo (export verifications as Arazzo workflows for interop).

These remain directional goals, separate from M1–M4 acceptance.

### Phase 4 — AI Factory layer (long-range)

**Goal**: when Onsager’s AI factory paradigm matures and begins producing other products at scale, Duhem becomes the verification infrastructure for that production line.

- Duhem-Onsager integration deepens: Onsager-generated artifacts come with auto-generated criteria; Duhem verification is the merge gate for Onsager’s factory output.
- The pattern Onsager demonstrates (AI factory + Duhem verification gate) becomes proof of a broader paradigm sellable to other organizations adopting AI-native development.

This phase is contingent on Onsager’s own roadmap. It is not blocking for Duhem’s market viability.

**Alignment note (2026-10-30):** #575 replaces the old calendar-based Phase-0/1 and Onsager daily-use sequence as the active delivery plan. Phases 2–4 remain long-range direction. This changes sequencing and records shipped status; it does not weaken holistic verification, mechanical judgment, stable criteria or verifier independence.

## 15. Risks and Open Questions

### Risks

- **Bandwidth dilution between Onsager and Duhem.** As a solo builder, simultaneous active development of two complex products risks shallow progress on both. Mitigation: explicit weekly designation of which project is “lead”; time-box Duhem MVP build (12 weeks); accept that Onsager’s pace and Duhem’s pace will not be balanced — one will drag the other in alternating windows.
- **Onsager dogfooding scope mismatch.** Onsager’s verification needs may not represent the broader market. Risk: Duhem optimizes for Onsager’s idiosyncrasies. Mitigation: parallel customer interviews from Phase 0 ensure external signal; resist Onsager-specific features that don’t generalize.
- **Open-source sustainability.** Open-sourcing the engine (Apache-2.0) removes the closed-source signaling problem but raises the inverse risk: a competitor or hyperscaler could run the open engine as a hosted service without contributing back. Mitigation: the commercial moat is the hosted cloud (generation service, evidence storage, retention, enterprise features) and operational excellence, not the engine source; the open-core boundary is drawn so that the engine's openness drives adoption while the managed service captures value.
- **Holistic verification is expensive.** Real environments cost more than mocks. Mitigation: cost is acknowledged and framed (production incident is more expensive); environment-share architecture amortizes setup; long-term, environment caching reduces per-run cost.
- **Generation quality.** AI-generated checks may miss edge cases. Mitigation: human review is mandatory; checks are frozen, not regenerated each run.
- **Maintenance burden.** Checks need updating when implementation changes intentionally. Mitigation: tight criteria-to-check coupling means impact is predictable; UI-snapshot churn handled by role-based locators.
- **Market category formation.** “Verification” as a distinct category from “testing” must be communicated. Mitigation: positioning around AI delivery is sharp; market formation already underway (Qodo, Antithesis raising at scale).
- **Schema lock-in before maturity.** The schema is open-source (Apache-2.0) while still at v0.x, so future breaking changes carry community cost. Mitigation: the schema is explicitly versioned (`duhem_schema::SCHEMA_VERSION`) and flagged v0.x with breaking changes expected; the `CHANGELOG.md` ledger and `## Schema impact` discipline make every breaking change deliberate and visible; v1.0 carries a deprecation policy. An open license does not freeze the schema — it makes its evolution auditable.

### Open Questions

- ~~**Schema OSS trigger.**~~ Resolved: the schema (and the whole engine) is open-source from v0.1.0; no maturity gate was used.
- ~~**Schema OSS license.**~~ Resolved (2026-06-29): **Apache-2.0**.
- ~~**CLI source disposition.**~~ Resolved: the CLI source is open-source (Apache-2.0) from v0.1.0.
- ~~**Self-hosted judge license terms.**~~ Resolved: the judge is open-source (Apache-2.0); self-hosting needs no separate license.
- **L3 visual assertion scope.** When do we add visual-baseline checks? What’s the cost of running a visual diff infrastructure?
- **Inconclusive escalation policy defaults.** Block on inconclusive (safe) or pass with warning (fast)? Probably a per-criterion configurable, but defaults matter.
- **Action marketplace governance.** Who reviews community-contributed action types? What’s the review bar?
- **MCP server semantics for AI agents.** Should AI agents be able to *propose* checks (which humans then review), or only *consume* checks?
- **Multi-tenancy model for evidence storage.** Per-org isolation seems right, but cross-org analytics for action-type quality could be valuable — how to balance?
- **Environment provisioning at scale.** How do we make production-equivalent environments cheap enough to run on every PR? Containerized snapshots? Ephemeral cluster slices?
- **Environment provisioning at scale**: how do we make production-equivalent environments cheap enough to run on every PR? Containerized snapshots? Ephemeral cluster slices?

-----

## Appendix A — Glossary

|Term                   |Definition                                                                                                                                                            |
|-----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------|
|Verification           |A complete cycle that produces a verdict for an artifact in a holistic environment                                                                                    |
|Verification Definition|The structured YAML format containing criteria and their checks for a feature; identified by content, not by filename: a top-level `criteria:` field marks a leaf and `verifications:` marks a root manifest; `verification:` is a name, not a discriminator (§10.2)|
|Root Manifest          |The canonical `duhem.yml` at project root that aggregates Verification Definitions and provides shared defaults; auto-discovered by the tool                          |
|Criterion              |A human-authored natural-language commitment about a feature                                                                                                          |
|Check                  |A structured executable verification unit derived from a criterion, exercising a slice of the delivery web                                                            |
|Step                   |A single action or observation within a check                                                                                                                         |
|Assertion              |A mechanical predicate over observed state                                                                                                                            |
|Verdict                |The aggregated outcome (pass / fail / inconclusive)                                                                                                                   |
|Evidence               |The append-only structured trace from a run                                                                                                                           |
|Artifact               |The thing being verified (typically a Git ref)                                                                                                                        |
|Run                    |One execution of a verification; its runtime lifecycle is independent of its optional judge verdict                                                                  |
|Action type            |A reusable, named operation invoked via `uses:`                                                                                                                       |
|Judge                  |The deterministic evaluator producing verdicts                                                                                                                        |
|Web                    |The full set of components, configurations, prompts, data, and runtime context that the artifact depends on; never decomposable into independently testable units     |

## Appendix B — Design Decisions

|Decision                |Choice                                    |Rationale                                                                  |
|------------------------|------------------------------------------|---------------------------------------------------------------------------|
|Name                    |Duhem                                     |After Pierre Duhem; AI delivery is the engineering instance of Duhem-Quine |
|Two-layer AC structure  |Criterion (free-form) + Check (structured)|Stable commitments separate from volatile implementation                   |
|Verification scope      |Holistic (the web)                        |Component testing is incompatible with AI-delivered systems per Duhem-Quine|
|Schema basis            |GitHub Actions style + Arazzo borrowings  |Cognitive familiarity; AI generation reliability; CI-native                |
|Verdict states          |Three-state (pass/fail/inconclusive)      |Real systems have flakes; binary forces wrong choices                      |
|Failure attribution     |Post-hoc, evidence-supported, human-led   |Localizing holistic failure cannot be automated honestly                   |
|Judge implementation    |Deterministic, no LLM                     |Trust requires AI not be the verifier of AI                                |
|UI testing scope (MVP)  |DOM-level + behavioral                    |Covers most user-visible failure modes; visual-baseline post-MVP           |
|Source posture          |Open source (Apache-2.0), open-core       |Adoption via the open engine; commercial moat is the hosted cloud, not source|
|Schema/engine OSS       |Open (Apache-2.0) from v0.1.0             |Pulled forward from the old Phase-2 gate; ecosystem adoption beats proprietary IP|
|First customer          |Onsager (dogfood; paused)|Real complexity, real urgency, continuous use, free testimonial            |
|Pricing anchor          |$30/seat/month                            |Validated by adjacent products (Qodo, CodeRabbit)                          |
|Build approach          |Solo founder + Claude Code                |Realistic given Sydney migration and parallel Onsager work                 |

## Appendix C — On Duhem-Quine

Pierre Duhem (1861–1916), French physicist and philosopher of science, argued in *La théorie physique* (1906) that physical theory is tested as a whole, not as individual hypotheses. When a prediction fails, the experimenter cannot tell from the failure alone whether the central hypothesis is wrong, or whether one of the auxiliary assumptions (about the apparatus, the measurement procedure, the broader theoretical framework) is what broke. He called this the “non-decisiveness of experimentum crucis.”

W.V.O. Quine (1908–2000), American logician and philosopher, generalized this in *Two Dogmas of Empiricism* (1951): “Any statement can be held true come what may, if we make drastic enough adjustments elsewhere in the system. Conversely, by the same token, no statement is immune to revision.”

The combined thesis — confirmation holism, or the Duhem-Quine thesis — has consequences across philosophy of science. For our purposes: any complex deployed software system instantiates this thesis. AI delivery, where the system includes prompts, contexts, tools, model versions, runtime infrastructure, and the code itself, instantiates it sharply. Verification of such systems must be holistic, must produce evidence sufficient for human investigation rather than false certainty about cause, and must accept the post-hoc nature of failure attribution as a fact, not a flaw.

Duhem the platform is named in honor of the man whose thesis tells us why we are necessary.

## Appendix D — Why Onsager dogfoods Duhem

Onsager was Duhem’s first dogfooding customer. **Onsager work is currently paused** (epic #225 P4). The reasoning below explains why a real product makes a valuable dogfood workload.

### What Onsager provides Duhem

**Real complexity reflective of target customers.** Onsager is not a toy app. It is a multi-package monorepo with agent sessions, an event-driven spine substrate, workflow orchestration, governance layers, and a shaping executor. The verification needs Onsager generates resemble what Duhem’s eventual paying customers will need. Verifying Onsager forces Duhem to handle non-trivial cases from day one.

**Real urgency.** Onsager’s development velocity depends on trustworthy verification of AI-delivered features. The builder of Duhem is the user of Duhem. The cost of Duhem being broken is felt by the same person who can fix it. This collapses the feedback loop that normally takes external customers months to close.

**Continuous use.** Duhem is exercised every PR, every day. Design flaws surface fast because they cause friction in the builder’s own work. This is the strongest possible signal-to-noise ratio for early product iteration.

> **Reframe (epic #225 — Duhem is a tool).** Product Verification Definitions live **with the product** in a co-located `.duhem/` suite (§10.1 Pattern D). Product owners run verification and pin-currency checks in their own CI (#380). A `pass` is trustworthy through mechanical judgment and a self-verified Duhem contract (§11.2), independent of where the checks live.

**Proof point for external sales.** When Duhem is ready for external customers, “we use it ourselves to verify a complex AI-orchestration platform” is a stronger claim than any synthetic case study. The product carries its own proof.

### What Duhem provides Onsager

**Verification of AI-generated artifacts.** Onsager’s own development uses AI coding assistants heavily. Duhem provides the structured verification layer that prevents AI-claimed completeness from masking actual failure.

**A demonstrable AI factory pattern.** When Onsager’s AI factory paradigm matures and begins producing other products at scale, Duhem is the verification gate that makes that production trustworthy. The Onsager-Duhem pair is itself a sellable pattern: AI factory + verification gate = trustworthy AI-delivered software at scale.

### Why this is not bootstrapping deadlock

A naive reading might worry that Onsager and Duhem cannot both be early simultaneously — each depends on the other being mature. This concern is mistaken because **Duhem in Phase 0 and Phase 1 is built without Onsager-paradigm dependencies**. Duhem is built directly using Claude Code as the development assistant, in the same way any solo founder would build a product today. It does not require Onsager to exist as an AI factory.

What Onsager provides Duhem is not infrastructure but customer use. Onsager is the workload Duhem verifies, not the production line that builds Duhem.

The factory paradigm — Onsager producing other products — is a future state (Phase 4+) where Duhem’s role becomes that of the production line’s quality gate. Duhem is built the conventional way while Onsager work is paused.
