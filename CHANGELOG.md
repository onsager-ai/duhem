# Changelog

All notable schema-impacting changes to Duhem are recorded here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
the schema-versioning policy (categories, bump cadence, v0.5 readiness
criteria) lives in the spec issue that introduced
`duhem_schema::SCHEMA_VERSION`. Each entry is tagged with one of
`[breaking]`, `[additive]`, or `[clarifying]`:

- **breaking** — field renamed/removed, action-type removed, semantic
  change. Bumps the minor under v0.x (v0.x → v0.x+1).
- **additive** — new optional field, new action type, new evidence
  variant. Bumps the patch (v0.x.y → v0.x.y+1).
- **clarifying** — doc-only, error-message wording, internal rename.
  Does not bump.

`SCHEMA_VERSION` advances in a dedicated bump commit that inserts
`## v0.x.y — YYYY-MM-DD` below `## Unreleased`, leaving `## Unreleased`
empty. The release commit is tagged `v0.x.y`.

**Entry style.** One bullet per landing — the tag, the
consumer-facing change, and (if `[breaking]`) the migration action,
ending in the PR ref `(#N)`. Each entry must fit on one line of at
most 400 characters. Design rationale, metrics, internal file paths,
and "found via" belong in the linked PR, not here.

The pre-consolidation long-form history for v0.1.0–v0.1.8 is frozen in
[`docs/changelog-archive.md`](docs/changelog-archive.md).

## Unreleased

- [additive] Allow hyphenated step IDs in dotted runtime expression paths. (#772)
- [breaking] The dashboard runs API returns up to 50 top-level runs by default. Follow its next-page Link header to read older runs, and use limit to request up to 100 roots. (#745)

## v0.9.8 — 2026-12-06

- [additive] Observe rendered text geometry and compare numeric values with an inclusive tolerance. (#747)
- [additive] Run WebKit mobile contexts and measure native or scoped synthetic CSS safe areas. (#748)

## v0.9.7 — 2026-11-26

- [additive] Include the generated Verification Definition schema in npm packages and identify it with a canonical `$id`. (#392)

## v0.9.6 — 2026-11-23

- [clarifying] Accept one JSON object from fenced or prose `llm/score` replies and reject ambiguous replies. (#708)

## v0.9.5 — 2026-11-23

- [additive] Default `llm/score` provider requests to a 60s timeout; explicit `timeout:` values still override it. (#708)

## v0.9.4 — 2026-11-23

- [clarifying] Add a worked rubric-scoring example with both provider shapes, missing scores, and a live OpenAI variant. (#708)
- [additive] Report non-verdict `scores` in RunSummary, run bundles, the terminal and dashboard, and map present scores to Harbor rewards. (#708)
- [additive] Add `llm/score` for rubric scores in evidence and `duhem run --no-scores` to skip them. Verdicts remain deterministic. (#708)
- [clarifying] Document eval tasks as Verification Definitions, with a Harbor adapter guide and executable reference example. (#707)

## v0.9.3 — 2026-11-21

- [clarifying] No schema change; republishes the v0.9.2 contents to npm, where v0.9.2 published only some platform packages. (#710)

## v0.9.2 — 2026-11-20

- [additive] Scoped root manifests can import shared flows and pages with repository-root-anchored `includes: [{catalog: .duhem/shared.yml}]`, without symlinks or inheriting parent provisioning and verifications. (#379)
- [clarifying] `duhem init` prints the directory form in its `Next:` hint. (#698)
- [additive] Dashboard runs list and run detail carry `run_number`, shown as a per-verification number with the ULID copyable; the run header is one compact line that names a failed setup or required cleanup, the run page keeps one scaffold across tabs and checks, and the Results rail can be hidden or collapsed. (#694)

## v0.9.1 — 2026-11-17

- [clarifying] Document that filtered runs with excluded criteria remain `inconclusive:empty_aggregation` and show how to gate selected checks from JSON claim scope and totals. (#644)
- [clarifying] `duhem run` documents nested evidence-store precedence and warns when an explicit `--db` is overridden by the parent store. (#634)
- [clarifying] Document VS Code YAML schema setup with a CLI-version-matched release URL, workspace mapping and the limits of JSON Schema validation. (#392)
- [clarifying] CLI and dashboard versions and upload skew errors include the build commit when available. (#687)

- [additive] Engine errors seal runs with an aborted terminal carrying optional error text; aborted replay and server ingest validate completed judgments without inventing a run verdict, and the dashboard displays the error. (#680)

- [additive] Assertion evidence marks recovery and cleanup diagnostics so replay and server ingest preserve the runtime's check verdicts; CI replays every finished stored run. (#683)
- [clarifying] A server rejects uploads carrying fields it doesn't know with a clear "upgrade the server" error instead of a hash mismatch; clients send their version. (#673)
- [additive] Runs record CI context (branch, PR, CI job URL) detected from GitHub Actions, GitLab and Buildkite, carried in RunBundle v1; the dashboard shows it and filters runs by repo, branch and PR. (#673)
- [additive] With a server configured, `duhem run` prints the run's server link (the combined run when sharded) and adds a summary with the link to the GitHub Actions job summary. (#673)

- [clarifying] Auto-send skips unfinished runs and keeps sending the rest of the tree after a rejected run, summarizing what was skipped. (#673)

- [additive] Run evidence records the effective inconclusive policy so replay and server ingest preserve manifest `warn` and `pass` verdicts without changing raw check results. (#673)

- [clarifying] Processes a check starts no longer inherit the outer run's shard, run id and server settings, so nested `duhem run` fixtures neither join the outer shard nor upload themselves. (#673)
- [clarifying] A rejected upload (auto-send or `duhem ship`) reports the server's reason along with the HTTP status. (#673)
- [clarifying] The dashboard's Verifications overview lists top-level runs only; nested and child runs stay reachable from their parent. (#673)

## v0.9.0 — 2026-11-16

- [additive] `duhem server` (alias `duhem dashboard`) and one `DUHEM_SERVER_URL`/`DUHEM_SERVER_TOKEN` setting; DUHEM_HUB_URL, DUHEM_HUB_TOKEN and DUHEM_DASHBOARD_URL remain as deprecated aliases. (#667)

- [additive] Dashboard aggregates distributed runs with pending coverage, configurable missing-shard grace, conflict rejection, per-shard provenance and missing units in failure envelopes. (#650)

- [additive] RunBundle v1 carries optional lineage and distributed plan fields; completed runs automatically send their trees through the content-hash-idempotent ship transport. (#650)
- [additive] Dashboard opt-in `--ingest` accepts bounded, authenticated run bundles and atomically stores replay-validated events, artifacts and lineage for existing reader routes. (#650)

- [additive] `duhem run` detects CI shards, partitions selected criteria and native runs deterministically, and records shard identity, manifest digest and expected partition in evidence and summaries. (#650)

- [additive] `duhem init` detects Cargo, npm/pnpm/yarn, pytest and Go tests and prints suggested native entries for review without changing scaffold files. (#649)

- [additive] native reports accept CTRF v0.2.0 with shared counts, masked evidence and failure navigation. (#649)

- [additive] Dashboard run pages show native runs and layer totals; failure envelopes index native failures and evidence, and suite native outcomes gate tree verdicts. (#649)

- [additive] Native runs parse JUnit XML reports, gate on test failures and report availability, and expose per-status counts, bounded masked failures and full report/result evidence blobs. (#649)

- [additive] `--filter native:<id>` selects native commands by exact or glob ID; unselected commands are excluded from execution and the gate, with exclusions shown in claim scope. (#649)

- [additive] Exit-code native runs (`native:`) execute under Duhem with optional output matching, gate the run without satisfying criteria, and appear in summaries with cross-layer counts and durations. (#649)

- [additive] Dashboard parent run page: tree verdict, children in execution order and a failures-first list; RunDetail gains children and duration. (#651)
- [additive] Failure envelope on a parent run lists failures from the whole run tree, tagged with run_id and verification. (#651)
- [additive] The whole run is first-class in terminal and JSON: manifest failure list, parent run id, and `RunSetSummary.run_id`. (#651)
- [clarifying] Flow steps, including cleanup, resolve `$params.*` inside runtime helper calls, as documented. (#642)
- [clarifying] api/poll `until:` must be the structured form; validate now rejects a string expression, matching the runtime. (#643)
- [breaking] fixtures:/needs:/$fixture.* removed; use flows with cleanup: (#615). (#618)

## v0.8.0 — 2026-11-10

- [clarifying] Add coverage checks for per-step validation across step-bearing blocks; schema behavior is unchanged. (#619)
- [additive] Reference and assertion paths accept quoted bracket keys such as `headers['content-type']` for keys that are not identifiers. (#603)
- [additive] New `ui/observe-console` action returns windowed page errors and console records with counts and completeness. (#603)
- [additive] `api/observe` accepts `window: { from_step, edge, duration }` and returns ordered request records with `count`, `complete` and `truncated`; legacy first-match behavior is unchanged. (#603)
- [additive] `ui/extract` accepts `field: rect` (CSS-px bounding rect plus scroll offsets) and `style: <property>` (computed CSS value). (#580)
- [additive] New `ui/emulate` action sets the check's viewport and `prefers-color-scheme` and reports the effective settings; each check and retry starts from defaults. (#580)
- [additive] New `ui/back` / `ui/forward` actions drive real browser history and report `from_url`, `url` and `navigated` (false when no entry exists). (#580)
- [additive] New `ui/press` and `ui/focus` actions, and `ui/assert-element` `expected: focused | not_focused`, for keyboard activation and focus identity. (#580)
- [additive] `api/call` and `api/observe` declare their response outputs (including `headers`) and add `body_bytes`, the response payload byte count (as received for `api/call`, browser-decoded for `api/observe`). (#603)
- [additive] steps: is a body form on any step — nested step groups with one label, entry-time if:/session:, and shared failure-gate state. (#614)
- [additive] flows: gain a cleanup: half (and cleanup_policy:) registered at the enclosing scope's exit and unwound LIFO with fixture down: blocks before teardown:, also on interruption, with required-cleanup gate semantics; for_each: is allowed in cleanup: and as a flow's first step. (#615)
- [clarifying] fixtures:/needs:/$fixture.* are deprecated and desugar to flows with cleanup:; duhem validate warns with the rewrite. Removal in v0.9.0. (#618)
- [clarifying] Manifest `defaults.timeout` is filled in only for actions whose `with:` declares `timeout`, so timeout-less actions such as `ui/capture-session` no longer reject a step under a suite default. (#632)
- [clarifying] Expression detection is consolidated into one shared predicate; inline definitions with inconsistent forms are retired. (#540)

## v0.7.2 — 2026-11-06

- [clarifying] Remove private consumer names from tracked source; consumers run `consumer-pins --pinned <version>` in their own CI, replacing the central registry and scheduled pin job; retire the tracker vocabulary scan. (#605)
- [additive] `if: <expr>` accepted on check steps, resolved against earlier steps/`$inputs`/`$setup` with source-located validation; gated judging steps stay visible in reports, an unresolvable condition makes its check `inconclusive:missing_observation`, as does reading a gated step's outputs. (#440)

## v0.7.1 — 2026-11-05

- [additive] Owned process actions record readiness, bounded logs, stop/restart and required cleanup for long-lived local binaries; process outputs from criterion/check setup and consumed fixtures are addressable from the check; non-process visibility unchanged. (#579)
- [additive] UI locators accept frame scoping, including nested and cross-origin iframes, for assertions and interactions. (#568)

## v0.7.0 — 2026-10-30

- [breaking] Remove ui/assert-state; assert the state's marker with ui/assert-element instead. (#588)
- [clarifying] Identify failing for_each iterations in existing reporter detail text. (#519)
- [additive] Add duhem coverage to report definitions with no recorded run in a supplied store. (#546)
- [breaking] Remove the --environment alias from run and resolve; use --profile NAME instead. (#589)
- [additive] Show explicit assertions in the dashboard rail and record their resolved operand values with existing secret masking. (#574)
- [additive] Reports and evidence retain authored, selected and recorded claim counts, filter exclusions and manifest leaf selection; human reports, JUnit and the dashboard expose reduced scope. (#531)
- [additive] RunSummary.verification carries the recorded leaf source path for single-leaf and manifest reports, so consumers can attribute verdicts without relying on array order. (#544)
- [clarifying] Unknown-action, contract-field, redundancy-lint and secret-path validation cover criterion- and check-level setup/teardown through the same block walker as other steps. (#538)
- [clarifying] Assertion type mismatches gate as fail; the spec distinguishes present null operands from absent fields, which remain inconclusive missing observations. (#537)

## v0.6.0 — 2026-10-30

- [breaking] Fixture down failures block the run gate by default while retaining body verdict and cleanup evidence; use cleanup_policy: diagnostic_only for intentional diagnostic cleanup. (#567)
- [clarifying] The dashboard wears the Duhem brand: the real mark and wordmark, a favicon set, bundled Inter for offline use, an ink-and-navy palette whose verdict colors meet WCAG AA in both themes, and a verdict mark in the run header that pulses while a run is live. (#560)
- [clarifying] The dashboard run header is a verdict band that reads in a screenshot: the verdict as a word at display size beside a larger verdict mark, a criteria tally with duration and finish time, and on fail the first failed check with its expected and observed values; it collapses to one line on scroll. (#563)

## v0.5.1 — 2026-09-24

- [clarifying] The dashboard Results rail links recorded setup, teardown, and fixture blocks at their scopes, with full lifecycle detail and enclosing context on check pages. (#557)

## v0.5.0 — 2026-09-23

- [breaking] Browser sessions cascade: leaves and criteria accept `session:`, and every setup/teardown/fixture block opens a fresh context seeded from the nearest enclosing session (`session: ~` opts out); a `call:` step's `session:` fills its flow's undeclared steps. (#548)
- [additive] `RunSummary` carries `lifecycle` — every setup/teardown/fixture block that ran, with its scope path, status, steps and failing step; reporters and the dashboard show them per scope. (#524)
- [additive] `setup:`/`teardown:` at every level and fixture `up:`/`down:` accept a direct `call:` to a reusable flow, with flow-attributed evidence and masked secret params. (#526)
- [breaking] A declared `teardown:` now always runs at leaf, criterion and check level, even with no same-level `setup:` or a setup that dispatched nothing; guard cleanup that assumes setup ran with `if:`. (#547)
- [clarifying] The reserved `capture/` output-name prefix is rejected in every lifecycle and fixture block, not only in a check's `steps:`, and refused at runtime as a backstop. (#532)
- [clarifying] The changelog lint requires a `## Unreleased` heading, and the preamble deleted by the v0.4.5 cut is restored. (#529)
- [clarifying] A whole-string `$` expression is accepted on a closed-enum `with:` field, deferring the value check to runtime as §10.3 already specifies. (#533)
- [clarifying] The run report's step list rail is now resizable — drag or keyboard the splitter (ArrowLeft/Right, Home/End, double-click to reset) to widen it for long step descriptions. (#436)
- [clarifying] Scrolling up in the run report's step detail no longer snaps the scroller a whole step's height; scroll-driven selection updates the rail and URL only, and rail click/keyboard/deep-link selection still scrolls into place. (#525)

## v0.4.5 — 2026-09-14

- [additive] Bounded `for_each:` now supports check steps and reusable flows with per-iteration assertion evaluation; `AssertionOutcome` and `AssertionEvaluated` gain optional zero-based `iteration` identity. Empty judging loops are inconclusive. (#521)
- [clarifying] Fixture `up:`/`down:` conditions and `for_each:` sources now reject undeclared steps and outputs at their source location, using the same validation as `setup:`/`teardown:` while preserving fixture scope diagnostics. (#515)
- [additive] `Step` accepts bounded `for_each:` (mandatory `max:`, `as:` binding, `uses:`/`call:`/`steps:` body) in non-judging lifecycle contexts; rejected with a location inside a check's `steps:` (Tier 2, gated behind #509). `flow` origins gain an optional `iteration`. (#443)
- [clarifying] The dashboard's run report groups a bounded loop's iterations into one construct with per-iteration disclosures, opening failing iterations while leaving every recorded step index unchanged; this is a read-side presentation change only. (#520)
- [additive] Schema 0.4.3: checks can declare isolated named browser sessions, route UI steps explicitly, and inspect session-attributed evidence; root defaults.max_sessions caps contexts per check (default 4). (#508)
- [additive] Skipped-step evidence carries optional condition and evaluated operands; check summaries, reporters, dashboard and failure envelopes expose non-zero gated judging-step counts without changing verdicts. (#509)
- [additive] `Criterion` and `Check` accept `setup:`/`teardown:` lifecycle blocks, symmetric with leaf-level `setup:`/`teardown:`; `setup_started`/`setup_step_started`/`setup_step_observation`/`setup_step_finished`/`setup_finished` carry an optional `criterion_id`. (#441)
- [clarifying] The dashboard's step row now reports the step's own duration instead of the gap since the previous event, and no longer occludes an expanded step's body or leaves a truncated step label with no tooltip. (#503)
- [clarifying] `duhem browser install` now shares `duhem run`'s auto-provision mechanics: it retries the Chromium install only on an actual distro refusal (not any failure), probes Node via `DUHEM_NODE` like the runtime does, and takes the same cross-process install lock. (#505)

## v0.4.0 — 2026-09-04

- [breaking] `$pages.<page>.<element>(args…)` fills `{}` placeholders in a catalog entry; braces in a page locator now carry meaning, so an entry with an unescaped brace must write it `{{`/`}}` or it is rejected. (#495)
- [additive] `step_finished`/`setup_step_finished` carry a masked `detail` naming the cause of an `error`/`timeout` outcome. (#494)
- [additive] `RunSummary`/`RunSetSummary` carry check-level `totals`; the default reporter prints a final summary line. (#493)
- [additive] `check_finished` carries `criterion_id` so a check with no steps is attributable in the report. (#490)

## v0.3.0 — 2026-08-28

- [clarifying] `just preflight` gates the branch merged with freshly fetched `origin/main`, refusing fetch failures and merge conflicts instead of reporting a branch-only green. (#474)
- [clarifying] The runtime SIGTERM test waits for an explicit abort-ready handshake and reports child status and output on failure. (#469)
- [clarifying] Lifecycle actions that run and return an error report missing observation, while genuine environmental precondition failures remain environment errors. (#452)
- [additive] UI actions extract attributes, live DOM properties, and rendered text through explicit sources or a closed `field:` table, and `ui/assert-element` directly judges extracted fields. (#445)
- [clarifying] `duhem-schema`'s manifest load-error vocabulary moves into `manifest_error.rs`; `manifest.rs` returns under the per-file token budget without an exemption. Public paths are unchanged. (#472)
- [additive] UI locators accept a raw `xpath` primary strategy, including inline `ui/click` locators. (#462)
- [breaking] `$`-leading `with:` values must parse as expressions before validation or execution, and expression string literals accept single or double quotes. (#461)
- [clarifying] `duhem run <directory>` discovers the nearest ancestor manifest and runs only its entries beneath that directory, preserving manifest context and rejecting an empty selection. (#464)
- [additive] Headed browser runs follow a maximized real window, while headless runs use a declared suite viewport with a 1280×720 default and record the effective mode in evidence. (#463)
- [clarifying] Run-report step detail synchronizes rail selection with scrolling, leads with outcome-specific evidence, and keeps run-scoped raw step data collapsed by default. (#465)
- [clarifying] A semantic validation error on a step that follows a multi-step `flows:` invocation now reports its authored `file:line:col` instead of falling back to the filename alone. (#408)
- [clarifying] `duhem-schema`'s validation error vocabulary and lifecycle-surface validators move into `validate_error.rs` and `validate_lifecycle.rs`; `validate.rs` now meets the per-file token budget without an exemption. Public paths are unchanged. (#411)
- [additive] `duhem run` discovers `.env` values for declared `env:` inputs without overriding exported variables, adds `--env-file` / `--no-env-file`, and supports the operational `DUHEM_SLOW_MO` browser delay. (#442)
- [additive] Verification Definitions support per-check `fixtures:` requested through `needs:`, with isolated output-backed cleanup and attributed lifecycle evidence. (#449)
- [additive] `setup:` and `teardown:` steps accept value-based `if:` expressions with static reference validation and fail-closed evaluation; check-step expressions remain rejected. (#440)
- [clarifying] Verification Definitions are total: validation requires a computable per-check worst-case step bound, and `duhem resolve` reports it; existing flow depth and cycle guards are instances of this enforceable commitment. (#444)
- [clarifying] `duhem run` now reports a `$pages.<page>.<element>.<field>` reference as malformed rather than unresolved, so its diagnostic matches `duhem validate` instead of blaming a missing local definition. (#438)
- [breaking] Catalog-aware validation now rejects unregistered `uses:` values; attempted error/timeout steps make verdicts inconclusive, the catalog adds page-free `ui/wait`, and root manifests may raise or lower its 60s default ceiling with `defaults.max_wait`. Migrate roadmap names or typos to registered actions. (#430, #431, #432)
- [clarifying] Run reports add a criterion-grouped suites tree with status-count filters and labeled check metadata, including collapsed delivery-web spans; this is a read-side presentation change only, with no schema or evidence-wire change. (#280)
- [additive] Verification Definitions accept leaf-scoped `teardown:` action steps after criteria and before `provision.down:`; `if: always` / `if: failure` now drain after step engine errors before the original error aborts the run. (#409)
- [additive] Run traces and the append-only evidence store record nested-run lineage (`parent_run_id` plus `suite` / `invocation` origin), and the dashboard renders that recorded hierarchy instead of grouping unrelated runs by verification basename. (#348)
- [additive] Verification Definitions accept an optional opaque `metadata:` map that is recorded in run evidence for downstream consumers and never affects verdicts. (#386)
- [clarifying] An undeclared `$inputs.<name>` reference now suggests every declared input whose exact `env:` matches and explains that `$inputs.*` uses declared input names. (#391)
- [breaking] validate now rejects a bare, unknown, or wrong-arity $runtime helper offline instead of failing mid-run as inconclusive. (#405)
- [clarifying] A failing comparison assertion's `detail` now labels the right operand by operator — `disallowed X` for `!=` and `expected < X` / `<=` / `>` / `>=` for ordering — so a failing `!=` no longer prints the same value as both actual and expected. `==` wording is unchanged. (#407)
- [clarifying] Semantic validation diagnostics now emit one file-tagged line per error and include exact line and column spans for offending reference values when recoverable; the grouped `N validation error(s):` preamble and count are removed. (#393)

## v0.2.2 — 2026-08-04

- [additive] Reusable flows accept an optional `description:` that the dashboard prefers for flow group labels while preserving the existing label fallback for undescribed flows. (#387)
- [additive] A run's recorded definition snapshot is now the composed Verification Definition — the leaf plus the effective manifest-level `flows:` and `pages:` it resolved against — so a leaf run by path is self-describing away from its repo, as #302 intended. Snapshot bytes therefore no longer match the source file; parse the snapshot as the effective run definition. (#387)

## v0.2.1 — 2026-08-04

- [additive] `duhem run <leaf-path>` resolves `$pages.*` and `call:` flow references through the nearest ancestor root manifest, matching no-path resolution; the run stays scoped to the requested leaf, and a leaf with unresolved references and no discoverable manifest fails naming exactly what's missing. (#384)

## v0.2.0 — 2026-08-03

- [clarifying] Assertions and verdicts share one three-state vocabulary; `skipped` is an execution fact on steps only, and gating follows judgment rather than a raw `satisfied` observation. (#374)
- [additive] Manifests and VDs accept a `flows:` catalog of parameterized step sequences, invoked from a check with `call:` and expanded into recorded steps. (#376)
- [additive] Manifests and VDs accept a `pages:` catalog of named locators, referenced from steps as `$pages.<page>.<name>`. (#375)
- [breaking] A failing step now blocks the rest of its check by default; steps accept `if: success|always|failure` to opt out. Add `if: always` to steps that must still run after a failure. (#374)
- [additive] Steps accept an optional `description:` — a prose label for what the step is for, shown in the run report and failure detail. (#373)
- [clarifying] New `duhem resolve` prints the fully composed document — merged includes, resolved inputs, and per-value provenance — without executing anything. (#372)
- [breaking] Naming pass: step `within:`→`timeout:`, step `secret:`→`secret_outputs:`, lifecycle `environment:`→`provision:`, `environments:`→`profiles:` (`defaults.profile`, `--profile`), and `inherits: [n]` folded into `inputs: { n: { inherit: true } }`. (#371)

## v0.1.9 — 2026-07-29

- [additive] Checks accept `session:` to seed their browser context from the new `ui/capture-session` action, so login can run once per run instead of once per check. (#347)
- [additive] Runtime lifecycle is separate from judge verdicts, with `running`, `finished`, `aborted`, inferred `orphaned`, heartbeat, and terminal trace events so completed unjudged runs are representable. (#352)
- [additive] Steps may declare `secret:` output paths whose values are masked like secret inputs, keeping credentials acquired at run time out of evidence. (#355)
- [additive] Manifests may declare `inputs:`, allowing credentials shared through `inherits:` to carry `env:` and `secret: true`. (#354)
- [additive] Inputs accept `env:` for sourcing values from process environment variables and `secret: true` for masking recorded or displayed values. (#346)
- [additive] Step-level screenshot storyboards and synchronized browser replay evidence are available. (#337)

## v0.1.8 — 2026-07-24

- _No schema-impacting changes._

## v0.1.7 — 2026-07-24

- [additive] Explicit assertions now record their authored expression and link single-step references to that step, so reporters can show the failed step with its expression and observed-versus-expected reason. (#280)

## v0.1.6 — 2026-07-24

- _No schema-impacting changes._

## v0.1.5 — 2026-07-24

- [additive] In-process progress streaming enables live terminal narration for `duhem run`, automatic on a TTY and controllable with `--live` or `--no-live`. (#299)
- [additive] A serving dashboard advertises its address beside the store, allowing `duhem run` to print a live run link from that address or `DUHEM_DASHBOARD_URL`. (#298)
- [additive] Implicit assertion events link back to their judging step and carry semantic failure details, allowing reporters to mark and explain the failed step. (#280)
- [additive] Assertion events carry their human-readable expression, and run-start events may embed the Verification Definition source for later inspection. (#302)

## v0.1.4 — 2026-07-21

- [additive] `outputs:` bindings now support renames and dotted or indexed extraction paths into raw step results; missing paths remain unrecorded and become inconclusive when referenced. (#273)
- [additive] Declared action outputs can be referenced without identity bindings in `outputs:`; bindings remain available for renames, aliases, and manual judgment control. (#267)
- [additive] `api/stream` declares its existing `stopped_reason` output, making it available to validation, description, and authoring references. (#268)
- [clarifying] Validation warns about redundant identity output bindings and explicit `satisfied == true` plumbing, while authoring guidance teaches the terse forms. (#267)

## v0.1.3 — 2026-07-20

- [additive] `$runtime.contains` supports substring tests on strings while retaining array membership, and assertion type mismatches now gate as failures instead of retryable environment errors. (#259)
- [clarifying] `duhem init` uses the published schema URL outside a checkout, and early Playwright-sidecar exits now suggest running `duhem browser install`. (#260)
- [additive] `Check.assertions` is optional when a judging step supplies `satisfied`; bind it explicitly to opt out, and checks without assertions or judging steps remain invalid. (#253)

## v0.1.2 — 2026-07-17

- [additive] UI locators add `label`, `testid`, `placeholder`, `css`, and standalone `text` strategies, with exactly one primary strategy required and existing locators remaining compatible. (#240)

## v0.1.1 — 2026-07-11

- [clarifying] UI checks can capture WebM video with `--capture-video`; on-failure capture retains video only for failing checks, and the dashboard renders it inline. (#215)
- [clarifying] Failure-envelope APIs return every non-passing check, assertion cause, delivery-web layer chain, capture URL, and first failing network request in one machine-readable document. (#216)
- [clarifying] Failed element assertions record the target rectangle for screenshot highlighting, or explicitly report that the target was not found. (#214)
- [clarifying] The dashboard compares runs through verdict transitions, side-by-side screenshots, network deltas, and an optional non-gating pixel-diff overlay. (#212, #213)
- [clarifying] The run-diff API compares against the latest prior passing run or an explicitly selected baseline and returns honest null baselines when none exists. (#211)
- [clarifying] Dashboard artifacts are inspectable in place through expandable HAR details, sandboxed searchable DOM snapshots, folded step timelines, and image thumbnails. (#210)
- [clarifying] Check evidence renders as a plain-language verdict summary and readable timeline with failing assertion causes, while preserving access to raw JSON. (#206)
- [clarifying] UI checks capture a redacted, size-bounded HAR network log under the existing capture policy. (#204)
- [clarifying] Non-passing UI checks capture screenshots and DOM snapshots by default; migrate authored output aliases away from the reserved `capture/` prefix. (#202)
- [additive] `duhem export` and `duhem ship` share a versioned run-bundle format, and the GitHub action can optionally ship bundles without affecting its verdict gate. (#194)
- [clarifying] Cross-run dashboard views add verification history, failure-first run details, and delivery-web span chains, including static export. (#193)
- [additive] Step-start events carry optional delivery-web layer tags, and the store exposes each check's ordered layer chain while remaining compatible with untagged traces. (#192)
- [additive] Verification Definitions and root manifests may declare one optional `project:` coordinate by repository, URL, image, or ID. (#191)
- [clarifying] The evidence store scopes runs by workspace, project, and verification, records verifier and target provenance, and exposes target status. (#190)
- [breaking] Evidence moves from per-run trace directories to SQLite, and `RunSummary` v2 renames `evidence_dir` to `store`. Migrate run and dashboard `--evidence-dir` to `--db`, use `--run-id` and `duhem export`, replace the action's `evidence-dir` output with `store` plus `run-id`, and update reporter plugins to v2. (#189)
- [additive] `db/observe` repeatedly queries SQL or MongoDB until row-count or row-field conditions pass or its budget expires. (#181)
- [clarifying] The Crawlab regression suite expands API coverage and image selection, fixes PATCH request shape, and `$runtime.exists` now returns false for an absent nested field on a present base. (#160)
- [additive] Mongo `db/query` coerces 24-hex string filters on ID fields to BSON ObjectIds. (#171)
- [additive] `$runtime.contains` and `$runtime.any` provide deterministic array-membership assertions. (#173)
- [additive] `api/call` accepts an optional mapping encoded as a deterministic query string. (#172)
- [clarifying] A private consumer’s verification definitions and supporting documentation adopt its updated product name. (#163)
- [clarifying] Specification sections 10.2, 10.3, 10.5–10.7, and 11.1 now match the shipped implementation. (#90, #91, #92, #93, #94, #95)
- [additive] `api/stream` follows SSE or chunked streams until a terminal event or timeout and exposes events, count, and stop reason for assertions. (#153)
- [clarifying] `duhem validate` accepts manifests and directories through the same discovery and loading path as `duhem run`. (#150)
- [clarifying] `duhem run --dry-run` prints resolved input names and values after precedence is applied. (#155)
- [breaking] Run flags `--seed` and `--headed` are removed, and `--inputs-file` is folded into repeatable `--inputs`. Migrate headed runs to `DUHEM_HEADED=1`, input files to `--inputs @file.yml`, and stop using `--seed`. (#151)
- [clarifying] Duhem self-verification adds dashboard and CLI regression suites covering the black-box command and UI contracts. (#148)

## v0.1.0 — 2026-06-29

- [clarifying] The first public release adds open-source README and contribution guidance, adopts Apache-2.0, and distributes the `duhem` CLI through npm and GitHub Releases. (#143)
- [clarifying] CLI manifest discovery walks ancestors, accepts the `.duhem.yml` alias, and supports `-f` overrides. (#69)
- [additive] Root manifests add default environment, timeout, inconclusive, and retry policy, while run summaries expose non-fatal warnings such as accepted inconclusive criteria. (#66)
- [additive] Root manifests compose shared and local configuration through bounded, cycle-checked `includes:` with root-wins merging. (#67)
- [additive] Verification Definitions may `inherit:` shared inputs from a parent manifest environment; unresolved or redeclared inherited inputs fail with an actionable remedy. (#135)
- [additive] Root manifests add named `environments:` with CLI selection, automatic single-environment selection, input precedence, and an environment-variable whitelist. (#68)
- [clarifying] Duhem publishes a JSON Schema for Verification Definition and manifest YAML and emits its schema header from `duhem init`. (#133)
- [clarifying] Validation rejects unresolved references in step payloads while preserving `default()` as the missing-reference escape hatch. (#134)
- [additive] Root manifests may provision one shared environment for the whole suite, with leaf environments suppressed and existing environment-control flags applied at suite scope. (#131)
- [additive] `RunSummary` reports each non-passing check's failed assertions, authored expressions, verdicts, and observed-versus-expected details without changing its additive contract version. (#125, #129)
- [additive] MongoDB `find:` support in `db/query` maps BSON results to judge-comparable JSON while preserving the SQL output contract. (#121)
- [additive] Pure runtime helpers add concatenation, length, case conversion, trimming, replacement, and missing-value defaults. (#119)
- [additive] `$runtime.format` composes scalar values through deterministic ordered placeholders and reports format or type errors mechanically. (#117)
- [additive] `api/poll` retries HTTP requests until a closed response condition passes or a timeout expires and exposes the final status and body for judgment. (#115)
- [clarifying] Environment setup and teardown scripts resolve correctly when a Verification Definition is supplied by relative path. (#110)
- [additive] `cli/invoke` runs a real command with configurable arguments, directory, environment, input, and timeout, exposing exit code and output for assertions. (#102)
- [additive] `db/query` and `db/seed` read and seed real PostgreSQL, MySQL, or SQLite databases and expose rows, row count, or affected rows for assertions. (#101)
- [clarifying] The Playwright sidecar falls back to cached or system Chromium and provides actionable installation or executable-override guidance when no browser is found. (#105)
- [additive] References can navigate nested object fields and array indices, with missing-field and non-navigable causes represented in evidence. (#104)
- [clarifying] Specification sections 10–11 now describe the shipped filter grammar, action payload typing, inconclusive causes, extensibility phase, judge logic, and enterprise roadmap. (#63)
- [clarifying] Pre-push guidance now reflects the repository's actual checks and merge-collision surfaces. (#70)
- [clarifying] `duhem dashboard` serves, live-streams, and statically exports a read-only view of recorded evidence. (#53, #84, #85, #86, #87)
- [additive] Root manifests and multi-leaf runs add polymorphic loading, run-set aggregation, and verification-aware filters. (#49)
- [clarifying] Schema-impact callouts, the live schema-version constant, and schema drift and changelog checks establish v0.x schema discipline. (#51)
- [additive] Verification Definitions add environment setup, teardown, and HTTP readiness hooks with lifecycle evidence and CLI controls. (#50)
- [clarifying] Phase 0 status is synchronized across project documentation and developer guidance. (#62)
- [clarifying] The Onsager dashboard verification targets the workspace-scoped Create Plan flow after its prior target was removed. (#79)
- [clarifying] Browser actions can launch system browsers through executable, channel, and argument environment overrides. (#82)
- [additive] `api/observe` passively records HTTP traffic through Playwright network interception. (#38)
- [additive] Reporter contract v1 adds `RunSummary`, subprocess plugins, and pretty and JUnit reference reporters. (#34)
- [additive] UI actions add typing, selection, URL assertion, and state assertion. (#37)
- [additive] Setup steps add ordered lifecycle evidence and a dedicated output-reference namespace. (#20)
- [additive] `api/call` performs active HTTP requests as the first API action. (#21)
- [breaking] Input types become the closed `string`, `integer`, `number`, `boolean`, `array`, and `object` catalog. Migrate CLI values to declared-type coercion and `Engine::run` callers from string maps to JSON-value maps. (#22)
- [additive] Evidence trace v1 records JSONL events, content-addressed blobs, a manifest, and deterministic replay. (#10)
- [additive] Judge v1 aggregates assertions into pass, fail, or typed inconclusive verdicts at check, criterion, and run levels. (#9)
- [additive] UI navigation, click, and element assertion establish the browser action contract and browser lifetimes. (#12)
- [additive] The initial Verification Definition schema, expression grammar, structural validation, and `duhem validate` CLI are available. (#8)
