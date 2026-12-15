---
name: verification-authoring
description: Author Duhem Verification Definitions (criteria + checks YAML) that verify your product's features. Use when asked to "write a verification", "spec acceptance criteria", "author checks", "verify this feature", "translate criteria to checks", "write criteria", or "draft a Verification Definition" against a product you verify with Duhem. Enforces Duhem's Holistic Verification Principle (no mocks of the web), the criteria-vs-checks separation (criteria stable, checks derivative), and the mechanical-judgment rule (no LLM-in-the-loop verdicts).
---

# verification-authoring

Author Verification Definitions for your product — the structured YAML
artifact holding a feature's acceptance criteria and the checks that
mechanically verify them. This is the central authoring discipline for
using Duhem to verify a product from the outside.

A Verification Definition exercises the **real, deployed web** — code +
prompts + tool wiring + data + runtime — together, and produces a verdict
by deterministic evaluation of structured assertions. No LLM is in the
verdict loop.

**Retrieve, don't recall.** Duhem's action catalog is versioned and
evolves; don't guess `with:` keys or output names from memory. Use the available structured question tool to ask the
CLI for the version-exact contract as you author:

```bash
duhem actions                 # list the action catalog
duhem describe api/call       # one action's with: / outputs / example
duhem validate <dir>          # field-check your VD against the catalog
duhem mcp                     # expose describe/actions/validate to your
                              #   coding agent over MCP, for AI-authoring
```

Author → `validate` → fix converges to a correct VD without any prior
Duhem knowledge. That's retrieval plus verification, not pretraining.

## Native runs

A root manifest or leaf VD can declare `native:` commands for the project's own
verification. They run in order after provisioning, before setup and criteria:

```yaml
native:
  - id: lint
    layer: static
    command: [sh, -c, 'echo checked']
    timeout: 30s
    expect: {exit_code: 0, stdout: {matches: checked}, stderr: {not_matches: warning}}
```

Each entry needs a unique `id` and nonempty argv `command`. Optional `layer` is
`unit|integration|e2e|static|other`; `cwd` defaults to the document directory,
`env` supplies child variables, and `required` defaults to true. Exit-code runs
count as one test. A wrong exit code or output match fails; timeout or spawn
failure is inconclusive. `required: false` reports the result without blocking.
Native results affect the overall gate, never satisfy criteria, and cannot be
referenced from expressions. Output and failure details are masked as evidence.
Add `report: {format: junit, path: report.xml}` for JUnit XML; the path is relative
to the native command's cwd. A pass needs the expected exit, matching output and
a parsed report with zero failures/errors. Missing or malformed reports and
timeouts are inconclusive. Skips count without failing. JSON and terminal reports
show individual test counts and bounded masked failures; evidence blobs retain
the source report and all normalized results. `format: ctrf` reads CTRF v0.2.0
JSON: pending counts as skipped and other as errored; unknown statuses or missing
required test fields are inconclusive. Missing `specVersion` is accepted; newer
major versions are inconclusive. Messages and traces are masked together.

`duhem init` detects Cargo, package test scripts (npm/pnpm/yarn), pytest and Go,
and prints suggested native entries for review and pasting into your root manifest.
Commands assume the project root as cwd; detection leaves scaffold files and exit
status unchanged. Nextest JUnit is proposed only when the ci profile
explicitly configures `[profile.ci.junit] path = "junit.xml"`. Review generated
commands and paths before running.

## When to use this skill

Use when:

- You're writing a Verification Definition for a feature of your product.
- Someone asks to "write criteria" or "translate criteria to checks".
- A feature needs a mechanically-judged acceptance test that exercises
  the real system end-to-end.

Skip when:

- The change is purely internal (build config, refactor with no
  externally observable behavior change). Those are unit/integration
  tests in your own toolchain, not Verification Definitions.

## Where the VD lives

Verification Definitions live **in your product repo**, co-located with
the product under a `.duhem/` suite. Scaffold one with:

```bash
duhem init --name <slug> .duhem/<slug>   # runnable skeleton in .duhem/
```

(`duhem init` defaults its target to `./verifications/<slug>/`, so pass
the `.duhem/<slug>` path explicitly to land it in your co-located suite.)

The skeleton is a single passing check against a known-good baseline —
mutate it toward your feature. `duhem run` discovers the `.duhem/`
manifest by walking up from the current directory (capped at the
enclosing `.git`), so `duhem run` from anywhere in the repo finds it;
`-f path/to/duhem.yml` overrides discovery.

Self-gate the suite in your product's own CI: run `duhem run` on the PR
and let the verdict gate merge.

## Eval tasks

For model or agent evaluation, turn each promise in the task brief into a
stable criterion and keep the VD outside the candidate sandbox. If a
library-only change has no observable surface, have the brief name its public
API and test it with a probe crate through `cli/invoke`; otherwise leave it
ungraded by Duhem. See [Eval tasks as Verification Definitions](https://github.com/onsager-ai/duhem/blob/main/docs/eval-tasks.md)
for the Harbor adapter contract.

## The two-layer structure

Duhem deliberately separates a feature's commitments from the mechanism
that verifies them:

```
Criterion  →  natural language, human-authored, stable across
              implementations.

Checks     →  structured YAML, AI-translatable, frozen after human
              review, one-or-many per criterion.
```

**Criteria are stable; checks are derivative.** When the implementation
changes, criteria do not. When criteria change, that's a real change to
the contract. Write criteria first, then translate each into checks. If a
criterion already exists (lifted from a spec / acceptance test), copy it
verbatim and translate mechanically — don't re-author it.

## Authoring loop

```
0. Scaffold: `duhem init --name <slug> .duhem/<slug>` → a runnable
   skeleton in `.duhem/` (a single passing baseline check to mutate).
   Pass the path explicitly — `init`'s default target is
   `./verifications/<slug>/`.
1. Lift criteria from the spec / acceptance test / PRD.
2. Validate the criteria are stable, intent-bearing, one-commitment-each.
3. Translate each criterion into one or more checks (steps + assertions).
4. Review the holistic-environment tax — no mocks of the web.
5. Self-validate: every assertion mechanical, every referenced output
   reachable, every check has a verdict.
6. Save the file (self-identifies via top-level `verification:`).
7. Register it in `.duhem/duhem.yml` if the suite uses a manifest.
```

### 1. Lift criteria

Find the source of intent for the feature — a spec's acceptance items, a
PRD, or the "what does done mean" answer a stakeholder gives. Each
criterion is **a single coherent commitment, in 1–3 sentences, that a
non-technical stakeholder can read and validate.** A feature typically
has 2–6 criteria.

A criterion expresses *intent*, not *procedure*:

> ✅ A user can create a workspace from the dashboard. The new workspace
> becomes immediately visible in their workspace list, and the user is
> navigated to the workspace's home page. No errors are shown.
>
> ❌ When the user clicks "Create Workspace", the system POSTs to
> `/workspaces` with `{name, owner_id}`, receives a 200 with the
> workspace ID, then redirects to `/workspaces/<id>`.

The first describes what "done" means. The second describes *how* — and
would have to be rewritten any time the implementation changes. That's a
check, not a criterion.

### 2. Validate criteria

Before translating, sanity-check each criterion:

- [ ] One coherent commitment (not "and also and also …").
- [ ] 1–3 sentences.
- [ ] Free of implementation language (no endpoint paths, function names,
      DB tables).
- [ ] Free of step-by-step procedure.
- [ ] A non-technical stakeholder could read it and say yes/no.
- [ ] Stable across plausible implementation changes.

If a criterion violates any of these, rewrite it before translating.

### 3. Translate to checks (terse by default)

Each criterion gets one or more checks. A check is a sequence of `steps`
(named actions) followed by `assertions` (mechanical predicates over
named outputs). **A single check should exercise a slice of the holistic
web** — UI input, network, API shape, data — not a single component.
Decomposing a check into per-component sub-checks loses what makes Duhem
Duhem.

Author the **terse form** — Duhem infers the ceremony:

- **`outputs:` is optional.** Reference any output an action declares
  directly as `$steps.<id>.outputs.<name>` — including nested paths
  (`$steps.home.outputs.body.data._id`). No `outputs:` block needed just
  to name a field. Add `outputs:` only to *rename* a field
  (`outputs: { code: status }`) or bind a *deep extraction* to a short
  alias (`outputs: { project_id: body.data._id }`) so you write the path
  once. An identity binding like `outputs: { foo: foo }` is a redundant
  no-op — `validate` flags it.
- **`assertions:` is optional for a judging step.** A `ui/assert-*` (or
  `api/poll`) step *is* the judgment — it emits `satisfied` and Duhem
  implicitly asserts `satisfied == true`. An all-assert check needs no
  `assertions:` block at all. Bind `satisfied` and assert it yourself
  only for manual control (e.g. a disjunction across steps). A check with
  neither `assertions:` nor a judging step is rejected at validate time.

Retrieve each action's real `with:` fields and outputs with
`duhem describe <uses>` before writing the step — don't guess. If you
genuinely need an action type the catalog doesn't have, that's a Duhem
engine change, not something to invent locally; don't silently mint new
`uses:` strings.

`api/call` and `api/observe` declare their response outputs, so reference
`status`, `body`, `body_text`, `headers` and `body_bytes` directly (`api/observe`
also has `method`, `url`, `request_body`, `request_headers`). `body_bytes` is an
integer count of the payload bytes after the client's content decoding, before
text or JSON conversion: `é` is `2`, an empty body is `0`; it is not
`Content-Length`. `headers` has lower-case names; use a dotted path such as
`headers.location` for hyphen-free names.

Common shape (terse):

```yaml
- id: AC-1.1
  description: <what slice of the web this check exercises>
  steps:
    - id: create
      description: Create the workspace through the public API
      uses: api/call
      with: { method: POST, url: $inputs.api_base/workspaces, timeout: 3s }
      # no outputs: block — status / body / body.id resolve directly
  assertions:
    - $steps.create.outputs.status == 200
    - type_check: { value: $steps.create.outputs.body.id, is: uuid }
```

Authoring rules:

- A step ID can contain internal hyphens in dotted references under
  `$steps` and `$setup`, as in `$steps.page-one-posts.outputs.count`.
  Use `$steps['page-one-posts'].outputs.count` on versions that require
  quoted bracket keys for hyphenated IDs.

- Use quoted bracket keys for object names such as
  `$steps.r.outputs.headers['content-type']`; escape quotes as `\'` and
  backslashes as `\\`. Keys must be nonempty. `[0]` indexes an array;
  `['0']` addresses an object key. The same syntax works on flow params,
  including page-call arguments: `$params.items[0]['a-b']`.

- Use `ui/observe-console` with a required same-session `window` to record
  page errors and console messages separately. Assert `complete == true`
  before interpreting `page_error_count` or `console_error_count` as absence;
  console levels are facts and do not themselves determine a verdict.

- For request counts or ordering, use `api/observe` with
  `window: { from_step: <earlier-id>, edge: start, duration: 1s }` on the
  same browser session. Assert `complete == true` before interpreting an
  empty `requests` array or zero `count` as absence. `truncated` signals
  dropped records; without `window`, observe returns the first matching response.

- Reference outputs by their fully-qualified path,
  `$steps.<id>.outputs.<name>`; add `outputs:` only for a rename or a
  deep-extraction alias.
- Use optional step `description:` for reader-facing intent. It labels
  reports ahead of `id` and `<uses> #<index>`; keep `id` terse and
  stable because references, diagnostics, and dashboard links use it.
- Timeouts (`timeout:`) are explicit on steps that observe something
  asynchronous.
- Steps default to `if: success`: an earlier execution `Error` /
  `Timeout` or failed implicit judgment gates the remaining default
  steps in that check. Binding a judging step's `satisfied` output opts
  out of both implicit judgment and gating, so a false observation can
  still participate in a later disjunction. Explicit `assertions:` are
  evaluated after the step sequence and cannot gate steps. Use
  `if: always` for teardown and `if: failure` for diagnostics that
  should run only after failure. Both still run after a step-level
  engine error before the original error aborts the run. A retried
  check runs its cleanup once per attempt, so cleanup steps must be
  idempotent. `if:` also accepts a value expression on check steps
  (`if: $steps.probe.outputs.row_count > 0`) that reads earlier steps in
  the same check, `$inputs` or `$setup`; the
  closed outcome vocabulary is `success | always | failure`, and
  `success` stays the default. A false condition gates the step and the
  report counts the gated judging step. A condition that cannot be
  resolved makes the check `inconclusive`, never a silent skip, and so
  does a later read of the gated step's outputs.
- Use role-based locators (`{ role: "button", name: "…" }`) for `ui/*`
  rather than CSS or XPath — UI churn invalidates the latter while
  role-based selectors track the user-visible affordance.
- A check with no verdict — neither `assertions:` nor a judging step — is
  a script, not a check. Reject it.
- The `capture/` output-name prefix is reserved for runner-emitted
  failure evidence (a failing `ui/*` check auto-records a screenshot,
  DOM, and network HAR). Captures are evidence for humans/agents, never
  judge input; an authored output under `capture/` is rejected at
  validate time.

#### Drive browser history

`ui/back` / `ui/forward` take only an optional `timeout:` and move through the
check's real browser history, so state the browser keeps for history entries
is what the next step observes. Assert `$steps.<id>.outputs.navigated`
(`true` when the browser moved, including same-document hash/`pushState`
entries; `false` with `url == from_url` when no entry exists) and read
`from_url` / `url` for the move. A missing entry is not an error and never
becomes a direct navigation.

#### Group steps under one label, condition or session

Every step declares exactly one of `uses:`, `call:` or `steps:`;
`for_each:` is a modifier that repeats it. A step with `steps:` is a
group: a label and a scope, not a boundary in the sequence.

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

- A group may carry `id:` (a label only), `description:`, `if:` and
  `session:`. It takes no `with:`, `outputs:`, `secret_outputs:`, `as:`
  or `max:` unless it is also a `for_each:` step. Groups work wherever
  steps do: check `steps:`, `setup:`/`teardown:`, flow bodies, flow
  `up:`/`down:`.
- The group's `if:` (`success | always | failure`, or a value
  expression) is evaluated once, when the group is entered. If false,
  every step inside is recorded as skipped and names the group as the
  cause. Steps inside keep their own `if:`; a group's `if: always` or
  `if: failure` is also the default for inner steps that declare none.
- Failure state is shared. A failure inside a group gates later default
  steps both inside and after it, and `if: failure` / `if: always` inside
  a group behave exactly as they do at the top level.
- Step ids inside a group share the enclosing namespace and must stay
  unique across the whole tree. `$steps.<id>` names an inner step; a
  group's own `id:` has no outputs, so `$steps.<group-id>` is a
  validation error.
- In a check that declares `sessions:`, `session: <name>` on a group
  fills every inner `ui/*` step that names none; a step's own `session:`
  wins.
- Loops stay one level deep: a `for_each:` body may contain groups, but
  no step anywhere under a `for_each:` may itself carry `for_each:`.
  `duhem resolve` reports the worst-case step count as the sum of the
  steps in the tree.

#### Share locators instead of copying them

For iframe contents, add `frame: { testid: report-shell-iframe }` to
the inner locator, for example `{ frame: { testid: report-shell-iframe },
role: heading, name: Weekly report }`. The frame is a structured locator;
it may itself contain `frame:` for nested documents. `scope:` stays
within the selected document. The same form works for named `$pages.*`
entries and locator-taking UI actions, including cross-origin frames.
The timeout includes frame readiness. An unavailable or ambiguous frame
cannot establish that its contents are absent.

For geometry and computed style, use `ui/extract` with `field: rect`
(`{x, y, width, height, top, right, bottom, left, scroll_x, scroll_y}` in CSS
px, relative to the element's own document viewport) or `style: <css-property>`
(the computed string, e.g. `rgb(17, 17, 17)`); assert thresholds in `assertions:`.

Use `field: text_geometry` to verify a label within its container. Assert
`value.text` against the expected rendered label, `value.line_count` against
the desired number of lines, and `value.fully_visible == true`. The observation
includes DOM-ordered fragment rects in the target frame's viewport CSS px.
It detects rectangular clipping, ellipsis, line clamp and zero opacity.
Outside supported horizontal rectangular layout, an `unsupported` reason
accompanies `fully_visible: false`. For alignment between pages, assert both
are ready before comparing coordinates under matched settings. Use bounded
`for_each:` with a complete set of independently supplied route pairs, or
compare equivalent extrema.

Keyboard and focus: `ui/press { key, locator?, timeout? }` takes a Playwright
key name or `+` chord (`Enter`, `Tab`, `Shift+Tab`, `Control+a`). With a
`locator` it focuses that element and presses; without one it presses on
whatever is focused and records `outputs.target` (`{tag, id, role, name}`,
sampled before the press; `name` approximates the accessible name). `ui/focus`
is programmatic `element.focus()`, not a user gesture; to verify keyboard
focus movement press `Tab`, then assert `expected: focused` (or
`not_focused`) on `ui/assert-element`. Focused means the element is its own
document's active element and that document has focus, including inside a
`frame:` document.

When two leaves use the same locator, declare it once in an ordinary
manifest include and reference it as `$pages.<group>.<name>`:

```yaml
# .duhem/pages.yml (included by .duhem/duhem.yml)
pages:
  login:
    username: { role: textbox, name: Username }
    submit: { role: button, name: Sign In }
  chat:
    history_item: { xpath: '(//article)[{}]' }

# a leaf step
- uses: ui/type
  with: { locator: $pages.login.username, text: $inputs.user }
- uses: ui/click
  with: { locator: $pages.chat.history_item($inputs.index) }
```

The catalog is flat below each group; do not add a `locators:` layer.
A leaf-local entry wins over a shared entry of the same name. Catalog
entries may use `$inputs.*` for dynamic scope text, but every leaf that
receives that catalog must declare each referenced input. `duhem
validate` catches dangling `$pages.*` names offline and suggests nearby
entries; `duhem resolve --provenance` lists the effective catalog and
the source file of each winning entry. For a selector template, call the
two-segment reference as `$pages.<group>.<name>(args…)`: arguments are
ordinary expressions and fill `{}` placeholders positionally across the
entry's string values. The argument count must exactly match the entry's
placeholder count or `duhem validate` rejects the call; use `{{` / `}}`
for literal braces. A bare reference to an entry containing `{}` is an
arity error.

#### Share step flows instead of copying sequences

Put a repeated action sequence in a `flows:` catalog on the root
manifest, an included fragment, or a leaf. Parameters are bound at each
`call:` and reuse the input type catalog:

```yaml
# flows.yml
flows:
  sign_in:
    description: Sign in with supplied credentials
    params:
      password: { type: string, secret: true }
      user: { type: string }
    steps:
      - uses: ui/type
        with: { locator: $pages.login.username, text: $params.user }
      - uses: ui/click
        with: { locator: $pages.login.submit }
      - id: landed
        uses: ui/assert-element
        with: { locator: $pages.login.welcome, expected: visible }
    outputs:
      signed_in: $steps.landed.outputs.satisfied

# leaf check
- id: login
  description: Sign in as the fixture user
  call: sign_in
  with: { user: $inputs.user, password: $inputs.password }
```

A flow body is hygienic: step `with:` values may reference only
`$params.*` and `$pages.*`, never the caller's `$inputs.*` or
`$steps.*`. Pass every dependency explicitly. The one intentional
`$steps.*` use is in the flow's own `outputs:` map, which defines the
entire caller-visible interface. Callers read only
`$steps.<call-id>.outputs.<declared-name>`; inner step ids are private.
`secret: true` parameters receive the same evidence masking as secret
inputs. Use `duhem resolve --provenance` to inspect the expanded action
sequence and its flow origins.

A `setup:`/`teardown:` block (leaf, criterion, or check) accepts
`call:` too, with the same `with:` binding and the same masking for
`secret: true` params:

```yaml
flows:
  delete_workspace:
    params:
      slug: { type: string }
    steps:
      - uses: api/call
        with: { method: DELETE, url: $runtime.format("/workspaces/{}", $params.slug) }

# check teardown
teardown:
  - id: cleanup
    call: delete_workspace
    with: { slug: $inputs.slug }
```

The one difference from a check's `call:`: a lifecycle block reads the
call's declared outputs through its own accessor,
`$setup.<call-id>.outputs.<name>` in `setup:`/`teardown:`, never
`$steps.*`, which a lifecycle block does not resolve.

#### Give a flow its own cleanup

A flow that creates something can remove it too: declare `cleanup:` next
to `steps:`. Whoever calls the flow gets the cleanup without writing it.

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
    # cleanup_policy: diagnostic_only   # optional; default is required
```

- The cleanup is registered when a `call:` to the flow starts running and
  runs, last registered first, when the scope that made the call ends:
  a check's `steps:` or `setup:` at the end of that check attempt (so
  again on every retry), a criterion's `setup:` at the end of the
  criterion, leaf `setup:` at the end of the run. It runs before that
  scope's own `teardown:`, in one last-registered-first order. It also
  runs if the run is interrupted.
  A call skipped by `if:` registers nothing; a body that fails partway
  still runs its cleanup, so write cleanup steps that tolerate a
  resource that was never created (`rm -f`).
- A flow may start with, or be, a `for_each:` step, and its `cleanup:`
  may loop too (same `max:` rule as everywhere). The call counts as
  started when its first body step actually runs, so a loop over an
  empty list registers nothing.
- A cleanup step reads `$params.*` and the same call's body outputs as
  `$steps.<body-id>.outputs.*`; nothing else, and callers cannot read
  cleanup steps. A flow with `cleanup:` cannot be called from
  `teardown:` or another flow's `cleanup:`.
- Every cleanup step is attempted even if one fails. By default a
  failing cleanup makes the run gate `fail` while the check keeps its own
  verdict; `cleanup_policy: diagnostic_only` keeps the failure visible
  without failing the run. A failure is a step error, timeout or a
  judging step that does not pass; a non-zero `exit_code` is data, so
  judge it with a judging action when it matters.
- The run report lists each registered cleanup with the flow, call and
  the scope that registered it, so the implicit registration is visible.

### 4. The holistic-environment tax — no mocks of the web

A Duhem check exercises real behavior end-to-end. **No mocking the web.**

- There is no `api/mock` or `db/stub` action — they don't exist by
  design.
- Don't write a check that runs against an in-memory test double of any
  subsystem the artifact depends on.
- If a check needs data preconditions (a seeded user, a pre-existing
  record), use `db/seed` (or an equivalent setup action) in the
  verification's `setup:` block, against the **real** database. Use
  `setup:` for once-per-verification preconditions; don't duplicate them
  inside every check.

If verifying the criterion would require mocking the web, that's a
signal either the criterion's assumptions are unstated (reformulate it
against the real web) or the check is the wrong shape. Don't paper over
it with a mock — stop and reconsider the criterion.

#### Bring the system up first with `provision:`

Most real checks need the system under test running before any check
observes it. Declare `provision:` on the VD or the suite manifest (one
shared environment for the whole suite) instead of assuming it's
already up:

```yaml
provision:
  up: ./scripts/up.sh          # required — stands up the real thing, no mocks
  down: ./scripts/down.sh      # optional teardown, runs regardless of verdict
  ready:
    http: { url: http://127.0.0.1:8080/health, timeout: 120s }
```

Duhem forks `up:` once before `setup:`, polls the optional `ready:`
probe, runs every check against the now-real environment, then forks
`down:` after the criteria loop completes. If the environment never
comes up, the run is `inconclusive` — never a false `pass`.
Provisioning `down:` failures are recorded as evidence and don't flip the
verdict; a flow's `cleanup:` uses the policy below.

#### Cleanup judgment

A flow's `cleanup:` is required by default. Set
`cleanup_policy: diagnostic_only` on that flow when its cleanup should
remain visible without blocking the run. The policy applies only to that
flow's `cleanup:`; `setup:` steps, leaf/criterion/check `teardown:`,
`provision.down:`, and diagnostic capture keep their existing behavior.

A required cleanup execution error, timeout, step-local runtime or dispatch
error, or a non-passing implicit judgment from an action that reports
`satisfied` (including a missing required judging output)
makes the effective run gate `fail` after the body. The check and criterion
results keep their body judgments. When the gate changes the run verdict, the
run record retains `body_verdict`; required failures from earlier retry
attempts remain gate-blocking even if a later body passes.

Returned values are observations unless the action judges them. A non-zero
`exit_code` from `cli/invoke` or an HTTP 500 response from `api/call` does not
by itself fail cleanup. To judge an HTTP cleanup result, use `api/poll` with
`method: GET` and `until: {status: 200}`.

This page-free example deliberately names a nonexistent executable, which
produces an execution error rather than a non-zero exit-code observation.
The body passes, the run gate fails, and `body_verdict` is `pass`:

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
`flows.resource`. The cleanup failure is still reported, but the passing
body leaves the run gate `pass`.

#### Migrating removed `fixtures:` and `needs:`

`fixtures:`, `needs:` and `$fixture.*` are removed in v0.9.0.
`duhem validate` and `duhem run` reject them with a source location and
the rewrite. Migrate each one to a flow with `cleanup:`:

| Removed | Use |
|---|---|
| `fixtures.<name>.up:` | `flows.<name>.steps:` |
| `fixtures.<name>.down:` | `flows.<name>.cleanup:` |
| `fixtures.<name>.cleanup_policy:` | `flows.<name>.cleanup_policy:` |
| `$fixture.<name>.<id>.outputs.*` in `down:` | `$steps.<id>.outputs.*` in `cleanup:` |
| `$fixture.<name>.<id>.outputs.*` in a check body or step | declare it in the flow's `outputs:`, give the call an `id:`, read `$setup.<call-id>.outputs.<name>` |
| `needs: [<name>]` on a check | `- id: <name>` + `call: <name>` at the end of the check's `setup:` |

### 5. Mechanical judgment — no LLM in the verdict

Every assertion must be a deterministic predicate the judge can evaluate.
Allowed forms:

- Boolean expression: `$steps.X.outputs.Y == 200`
- Type check: `type_check: { value: …, is: uuid|string|integer|float|boolean|object|array|null }`
- Numeric tolerance: `$runtime.within(actual, expected, tolerance)` — the
  absolute difference may equal the tolerance. Use finite numbers and a
  nonnegative tolerance. Assertion evidence records all evaluated operands.
- Pattern match: `$runtime.matches(value, "regex")`
- Membership: `$runtime.contains(haystack, needle)` — literal substring
  on a string, element membership on an array
- Existence: `exists: $steps.X.outputs.Y`
- Cross-step consistency: `equal: [$steps.A.outputs.X, $steps.B.outputs.X]`

Things that look like assertions but aren't: "the response makes sense",
"an LLM grades the output", "the screenshot looks right". None are
mechanical; none are allowed. A type error in an assertion (e.g.
`contains` against a number) is a `fail` that names the mismatch, not a
silent pass. If a criterion seems to require non-mechanical judgment,
split it until each piece is mechanical, or note explicitly that it
can't be Duhem-verified today — don't paper over it.

Use `llm/score` to record optional feedback on a declared rubric, such as
clarity of an explanation. Keep observable acceptance requirements in
mechanical assertions. Score steps send their rubric and declared observations
to the provider. Assertions and step conditions cannot read score outputs.
Use `duhem describe llm/score` for the action fields and pass
`duhem run --no-scores` to skip scoring.

### 6. Self-validate

Before saving, walk through — then let `duhem validate` close the loop:

- [ ] Each criterion appears verbatim under `criteria:` with an `id:`
      (`AC-1`, `AC-2`, …).
- [ ] Each criterion has at least one check.
- [ ] Each check has a non-empty `steps:` and a verdict (an `assertions:`
      block **or** a judging step).
- [ ] Every referenced output is one the action declares (or is bound via
      `outputs:` for a rename/extraction).
- [ ] Every assertion is one of the allowed mechanical forms.
- [ ] No mock action types; no LLM-grading anywhere.
- [ ] Action types come from the catalog (`duhem actions`).

### 7. Save and register

The file can be named anything (it self-identifies via a top-level
`verification:` / `criteria:`). Conventional names:
`<feature>.verification.yml`, `<feature>.yml`, `verification.yml`. If the
suite uses a `.duhem/duhem.yml` manifest, add the file to
`verifications:`; a standalone file run via `duhem run <file>` needs no
manifest entry.

Running a leaf by path still resolves shared context: `duhem run
<leaf-path>` walks that file's own ancestors (capped at the enclosing
`.git`) for a root manifest, the same search the no-path form uses, and
merges its `pages:`/`flows:` catalog into the leaf so `$pages.*` and
`call:` references still resolve. Sibling `verifications:` entries the
manifest lists are not loaded or run — the run stays scoped to just the
requested leaf. A leaf with an unresolved `$pages.*` or `call:` name and
no discoverable manifest fails at validate/run time naming exactly what
it needs.

For an independently run scoped manifest, use a catalog-only import:

```yaml
# .duhem/regression/duhem.yml
manifest_version: 1
includes:
  - catalog: .duhem/shared.yml
verifications:
  - path: check.yml
```

This reads `.duhem/shared.yml` from the repository root. That file may
contain only `pages:` and `flows:`. The anchor is the nearest ancestor
directory of the invoked root manifest containing a `.git` directory or
file, or the invoked root's own directory if none exists. Other manifests
do not affect the anchor. Imports in nested partials keep the same
anchor. Paths refuse absolute paths, `..`, and symlinks escaping the anchor.
The enclosing suite's provisioning, profiles and verification list are not
inherited. Ordinary string includes remain relative to the declaring file;
root entries win over imports, and leaf-local catalog entries win last.

### Secret inputs and acquired credentials

Never commit a credential as an input `default:` or pass it in a
long-lived command line. Declare its process-environment source and
mark it secret:

```yaml
inputs:
  db_dsn:
    type: string
    env: DATABASE_URL
    secret: true
```

Resolution is `--inputs` → selected profile → declared `env:` →
`default:`. Registered secret values, plus their base64,
percent-encoded, and JSON-string-escaped forms, are exact-substring
masked from recorded text and terminal output. Screenshots/video are
not masked, and other transformations do not match, so do not render
credentials into the product UI. Prefer high-entropy fixture values;
short/common values can over-mask the evidence bundle and produce a
run-time warning.

When multiple Verification Definitions share a credential, declare it
once in the suite manifest and let each consumer inherit the name:

```yaml
# .duhem/duhem.yml
inputs:
  db_dsn:
    type: string
    env: DATABASE_URL
    secret: true
verifications:
  - path: database/duhem.yml

# .duhem/database/duhem.yml
inputs:
  db_dsn: { inherit: true, secret: true }
```

The manifest declaration owns type checking, `env:`, and `default:`;
the leaf may add `secret: true`, and selected `profiles:` entries
continue to supply values. Resolution is `--inputs` → selected profile
→ manifest `env:` → manifest `default:`. An inherited leaf declaration
cannot carry `type:` or `default:`.

When a login or setup action returns a credential, declare its scalar
output path on the producing step:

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

`secret_outputs:` paths start at an output declared by the action contract and
must resolve to one scalar. `body.data` and `body.items[0].key` are
valid scalar leaves; `body` when it is an object and `body.items` when
it is an array are errors. Do not name a whole response subtree: exact
serialization masking almost never matches later evidence, while
masking every leaf can swallow unrelated values. Registration happens
before the producing step records its response, so its own observations
and later references become `[redacted:login.body.data]`. An action may
also mark a credential output secret in its contract, requiring no
authored `secret_outputs:` entry.

### Reuse an acquired browser session

Authenticate once in `setup:`, capture the resulting Playwright
storage state, and seed each authenticated check explicitly:

```yaml
setup:
  - uses: ui/navigate
    with: { url: "$inputs.base_url/login" }
  - uses: ui/type
    with: { locator: { label: Password }, text: $inputs.password }
  - uses: ui/click
    with: { locator: { role: button, name: Sign in } }
  - id: session
    uses: ui/capture-session

criteria:
  - id: AC-1
    description: An authenticated user sees the workspace list.
    checks:
      - id: AC-1.1
        session: $setup.session.outputs.state
        steps:
          - uses: ui/navigate
            with: { url: "$inputs.base_url/workspaces" }
          - uses: ui/assert-element
            with:
              locator: { role: heading, name: Workspaces }
              expected: visible
```

`session:` must be one whole-string `$` reference. Do not hand-author
cookies or local storage: acquire the state by exercising the real
login surface. Each check still receives a fresh browser context
seeded from that baseline, so mutations do not cross between checks.
Use `session: ~` for a signed-out scope beneath an authenticated parent. `ui/capture-session` marks its
structured `state` output secret by contract; do not add an authored
`secret_outputs:` entry for it.

## Viewport and color-scheme emulation

`ui/emulate` sets the check's own viewport (`viewport: { width, height }`,
positive integer CSS px) and/or `color_scheme: light | dark | no-preference`.
At least one field is required. It applies to the check's page for later
steps, so place it before the `ui/navigate` that should see it. Each check
and each retry attempt starts from the run viewport and host-default color
scheme again; emulation never leaks to siblings. Its `viewport` and
`color_scheme` outputs are read back from the page (`innerWidth/innerHeight`
and `prefers-color-scheme` media queries), not echoed from `with:`. Assert the
effect with `ui/assert-element` on media-query-dependent elements. Chromium
reports `no-preference` as `light`. In headed runs the window sizes the page
and `viewport` is best effort, so rely on the read-back output.

## WebKit and CSS safe areas

Install the pinned browser with `duhem browser install --engine webkit`.
For an iPhone-sized context use `duhem run --browser-engine webkit
--browser-device "iPhone 13" …`. The device name must match a descriptor in
the bundled Playwright catalog for the selected engine. Device runs require
headless mode. An explicit `--viewport` or manifest `defaults.viewport`
overrides the descriptor viewport. The trace records the engine, version,
descriptor and initial context settings.

`ui/measure-safe-area` reports the browser's native `env(safe-area-inset-*)`
CSS values in `native`. Check `native.supported` before using the values.
Supported browsers can report zero. Use at most 16 named `samples` to read
`rect`, `padding_bottom` or `text_geometry` for unique top-level locators.
Compare each `bottom_clearance` to an independent expectation. For text,
read `value.fully_visible` and the per-fragment clearances as well.

For an injected inset, use a unique top-level `scope`, an existing app CSS
hook `property` and a numeric `px` from 0 to 256. The hook is restored after
sampling. Assert over both `override.computed_px` and the measured layout.
This verifies the app's response to a synthetic CSS value. Device behavior
requires evidence from that device.

## Worked example template

```yaml
verification: <descriptive name>
spec_ref: <link to the spec / doc this verifies>

inputs:
  api_base:
    type: string
    default: https://staging.example.com

setup:
  # once-per-verification preconditions — real environment, no mocks
  - uses: db/seed
    with:
      table: users
      rows:
        - { id: $runtime.uuid(), email: "test@example.com" }

criteria:
  - id: AC-1
    description: |
      <verbatim from the spec; 1-3 sentences; intent over implementation>
    checks:
      - id: AC-1.1
        description: <what slice of the web this check exercises>
        steps:
          - id: <step-id>
            uses: <action-type>
            with: { … }
            # add outputs: only to rename or deep-extract a field
        assertions:
          - <mechanical predicate over $steps.<id>.outputs.<name>>
```

## Anti-patterns (don't)

- **Criteria with implementation details.** "Click the button at
  `#create-workspace`" is a check pretending to be a criterion. Rewrite
  as "A user can create a workspace from the dashboard."
- **A check with no verdict.** Neither an `assertions:` block nor a
  judging step — it's a recording, not a check.
- **Redundant identity bindings.** `outputs: { foo: foo }` does nothing —
  reference `$steps.<id>.outputs.foo` directly. `outputs:` is for a
  *rename* or a *deep extraction*, not for re-declaring a native output.
- **Mocks anywhere.** No `api/mock`, no `db/stub`, no time-freeze
  short-circuits. The web Duhem verifies is the real one.
- **LLM-grading assertions.** Non-mechanical judgment is out.
- **One mega-criterion.** "User can create, list, edit, archive, and
  delete workspaces" is five criteria.
- **Re-authoring frozen checks every run.** Checks are authored once,
  reviewed, then frozen. Regenerating them from scratch reintroduces the
  drift Duhem exists to prevent.
- **Verifications that smuggle in unit tests.** A check that exercises a
  single function in isolation isn't holistic — expand its scope to a
  real web slice or remove it.

## References

- `duhem actions` / `duhem describe <uses>` — the version-exact action
  catalog and per-action contract. Author against these, not memory.
- `duhem validate <dir>` — field-checks your VD and names valid options
  on a miss.
- `duhem resolve <dir> --provenance` — prints the merged, resolved
  document without running it. Use this when an include, profile,
  inherited input, or default produced a surprising value:

  ```bash
  duhem resolve .duhem --profile staging --provenance
  duhem resolve .duhem --profile staging --format json > resolved.json
  ```

  Secrets remain `••••••`, and validation failures appear in the
  output. The command has no browser, provisioning, evidence-write, or
  network side effects.
- `duhem run <dir>` — runs the suite (exit 0 == pass). Add
  `--reporter json` for structured verdicts and recorded claim scope;
  the default reporter prints the verdict, totals and scope. A filtered
  pass covers only selected claims: inspect authored, selected and recorded
  counts plus exclusions. Manifest directory/name selection also records
  authored versus selected leaves. Reports written before these fields
  existed have unknown authored scope; recorded counts alone cannot prove
  complete coverage. Keep required CI claim scope explicit.
- `duhem mcp` — exposes describe/actions/validate to your coding agent
  over MCP for AI-assisted authoring.
- The Duhem documentation for the Holistic Verification Principle, the
  criteria-vs-checks separation, and the full Verification Definition
  schema.

### Session inheritance and cleanup

Declare scalar `session: $inputs.operator_session` on a leaf, criterion, or
check. Omission inherits the nearest declaration; `session: ~` stops it.
Every setup, body, teardown, and flow cleanup block opens fresh contexts
from the seed. Cleanup must navigate again; body cookies and page state do
not carry into cleanup. Browser-free blocks open no contexts.

Seeds resolve at the first context opening and stay fixed across retries.
Leaf seeds reference inputs only, criterion seeds may also reference leaf
setup outputs, and check seeds may also reference criterion setup outputs.
A scope cannot seed itself from its own setup outputs.

With check `sessions:`, each block opens fresh contexts for the named entries.
Select a name on each browser step, or put `session: <name>` on a `call:`:
undeclared inner browser selectors inherit it; explicit inner selectors win.
Call selectors require a named-sessions check. `defaults.max_sessions` caps
simultaneously open contexts per check (default 4).


### Check recorded invocation coverage

Use `duhem coverage <leaf-or-manifest-or-directory> --db <existing-store>`
to list definitions and their latest recorded run start. `--format json`
provides structured output. Directory discovery recognizes conventional
Duhem filenames and manifest-declared leaves. `no_recorded_run` is limited
to the supplied store and canonical absolute source paths: supply `--base DIR` with the original invocation directory for relative
records. Without a base they are explicitly counted as unmatched; paths
from moved working copies are not guessed. Reporting never proves
that an unseen invocation did not happen or that a check body completed.

### Own long-lived local services

For a server or watcher that must remain alive across steps, retrieve
`duhem describe process/start` / `inspect` / `stop` / `restart` from the
installed version. These actions are available after v0.7.0. `command` is
an executable, `args` is a string array, and stdin is closed. Pass secrets
through declared secret inputs. HTTP or stdout/stderr-regex readiness has
an explicit timeout; without a probe `ready: false` means spawned only.

Start in check `setup` or a flow with `cleanup:` when the check must stop/restart it.
Enclosing leaf/criterion handles are inspect-only; sibling checks and
retries cannot mutate each other's processes. Restart returns a fresh
handle/generation, stops the old group before replacement, and preserves
product-owned state. Assert actual response/publication/recovery facts;
none of the four actions implicitly judges the product.

`inspect` logs are bounded (64 KiB and 1024 records per stream), masked
across reads, and carry cursors, generation, truncation and dropped-byte
facts. A cursor belongs to its original handle. Always-required runtime
cleanup follows authored cleanup at owner scope exit, even in a
`diagnostic_only` flow cleanup or with `--keep-env`. Failed finalization blocks
the effective gate while preserving body judgment. Linux/macOS are
supported first; other platforms reject before spawn. Do not daemonize or
escape the owned group. Fixed ports and disposable state remain flow
responsibilities.
