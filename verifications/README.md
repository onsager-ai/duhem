# Verification corpus

This directory holds **Duhem's own** Verification Definitions (VDs) —
where you come to *watch Duhem author real checks*. Every file here runs
end-to-end against a real target; none of it is mocked (that's the
[Holistic Verification Principle](../docs/duhem-spec.md#8-the-holistic-verification-principle)).

Two kinds of directory live here, for two kinds of reader:

- **Feature examples** (`*-example/`) — each isolates ONE manifest or
  authoring feature and works it end-to-end, with a spec number in its
  header comment. Walk them in the ladder below to learn Duhem's shape
  one concept at a time.
- **Self-verification suites** — Duhem's dogfood: full-scale VDs that
  drive the *shipped* `duhem` binary, its dashboard, and the DB actions,
  and gate this repo's CI. Read these for what a real, multi-step,
  real-system check looks like.

> New to Duhem? Start with the
> [getting-started guide](../docs/getting-started.md), then walk the
> ladder below in order. From the repo root, `duhem run
> verifications/<dir>` runs any of them.

The [native greeting example](native-example/) combines an exit-code run with
output expectations, real Node tests producing JUnit, and an independent CLI
criterion. The CLI suite drives required-failure, missing-report, and diagnostic
controls against the same project. The [root CI manifest](../duhem.yml) runs
these alongside the CLI regression, owned-process, check-conditions,
flow-cleanup, step-groups, and [Rust verification](duhem-rust/duhem.yml) suites.
The Rust suite owns the single required `cargo test --workspace` native gate.
The manifest also runs fmt/clippy and xtask checks, validates every top-level
suite and native-control fixture, and is split across CI's `duhem run (1/2)`
and `duhem run (2/2)` jobs. Build the debug CLI and use Node 24, then run
`./target/debug/duhem run duhem.yml --no-live --db .duhem/duhem.db` from the repo
root. Browser/dashboard and sharding-example checks retain separate jobs. (#672)

The [per-row validation example](for-each-rows-example/duhem.yml) applies
the same assertions to every row with bounded `for_each:` (#521).

The [bracket keys example](bracket-keys-example/duhem.yml) asserts
hyphenated JSON response keys with `['…']` paths against a local fixture in
the API smoke suite (#603).

The [request window example](observe-window-example/duhem.yml) asserts a
complete browser request collection against a local fixture (#603).

The [bottom-bar example](safe-area-example/README.md) runs in a WebKit mobile
context and checks native CSS safe-area readback and scoped synthetic insets
against a local fixture (#748).

## Feature examples — the learning ladder

Read top to bottom: each leans on the mental model the previous one
built. Examples 1–4 are single-file authoring; 5–7 are suite
composition.

| # | Directory | Teaches | Runs against | Spec |
|--:|-----------|---------|--------------|:----:|
| 1 | [`defaults-example`](defaults-example/) | Root-manifest `defaults:` — set the suite-wide timeout + inconclusive policy **once**, not per leaf | nothing — fully offline (`noop/*`) | #66 |
| 2 | [`implicit-outputs-example`](implicit-outputs-example/) | Reference `$steps.<id>.outputs.<field>` with **no `outputs:` ceremony** — the validator resolves it against the action contract | network (`api/call` → example.com) | #267 |
| 3 | [`implicit-judgment-example`](implicit-judgment-example/) | Judging steps (`ui/assert-*`, `api/poll`) **self-assert** — an all-assert check needs no `assertions:` block; contrasts terse vs. explicit authoring | browser + a local login app on `:8080` | #253 |
| 4 | [`includes-example`](includes-example/) | `includes:` composition — a shared committed fragment plus a per-developer override, under the root-wins merge rule | network | #67 |
| 5 | [`environments-example`](environments-example/) | Named `profiles:` — declare configs, select one (`--profile`), feed the leaf input chain and the `$env.*` whitelist | network | #68 |
| 6 | [`inherits-example`](inherits-example/) | Inherited inputs — a leaf marks names `inherit: true` under `inputs:` and reads suite-wide values the manifest provides (a DI container) | network | #135 |
| 7 | [`manifest-inputs-example`](manifest-inputs-example/) | Manifest input declarations — attach type, process `env:`, and `secret: true` once to a credential inherited by multiple leaves | local process (`cli/invoke`) + `DUHEM_EXAMPLE_PASSWORD` | #354 |
| 8 | [`secret-outputs-example`](secret-outputs-example/) | Mark a scalar output from a login step `secret_outputs:` before using it in a later authenticated request | network (`api/call`) | #355 |
| 9 | [`step-gating-example`](step-gating-example/) | Gate ordinary work, failure-only diagnostics, and unconditional cleanup with the closed `if:` vocabulary | local process (`cli/invoke`) | #365 |
| 10 | [`pages-example`](pages-example/) | Share a two-level `pages:` locator catalog through `includes:` and consume the same entry from sibling leaves | browser + inline fixture pages | #366 |
| 11 | [`flows-example`](flows-example/) | Reuse a parameterized `flows:` sign-in sequence from sibling leaves while preserving expanded-step evidence | browser + inline fixture pages | #367 |
| 12 | [`stepless-check-example`](stepless-check-example/) | Judge inputs and pure runtime expressions with `steps: []` while retaining check ownership in evidence | nothing — fully offline | #490 |
| 13 | [`lifecycle-hooks-example`](lifecycle-hooks-example/) | Criterion- and check-level `setup:`/`teardown:`, symmetric with leaf `setup:`/`teardown:` — the run report's resolved hook chain names each level and where it was declared | local process (`cli/invoke`) | #441 |
| 14 | [`lifecycle-call-example`](lifecycle-call-example/) | A direct `call:` to a reusable flow in leaf `setup:`/`teardown:` and check `teardown:` — no `for_each:` wrapper — with the call's declared output read back via `$setup.<call-id>.outputs.<name>` | local DB (`db/query` → sqlite `:memory:`) | #526 |
| 15 | [`lifecycle-report-example`](lifecycle-report-example/) | Recorded lifecycle reporting — a passing setup, a per-check flow `cleanup:`, and a deliberately failing teardown remain visible by scope without changing the passing verdict | SQLite in memory (`db/query`) | #524 |
| 16 | [`check-conditions-example`](check-conditions-example/) | Value-based `if:` on check steps — a true condition runs the step, a false one gates it and the gated judging step is counted in the report | SQLite in memory (`db/query`, `db/observe`) | #440 |
| 17 | [`flow-cleanup-example`](flow-cleanup-example/) | A flow's `cleanup:` half — registered when a check calls the flow and run LIFO when the check ends, so a temporary resource is removed without the caller remembering | local process (`cli/invoke`) | #615 |
| 18 | [`step-groups-example`](step-groups-example/) | Group steps with `steps:` — one label, one entry-time `if:` and one shared failure gate | local process (`cli/invoke`) | #614 |

The CLI self-verification suite also carries the leaf-scoped cleanup
worked example at
[`duhem-cli/fixtures/cleanup/duhem.yml`](duhem-cli/fixtures/cleanup/duhem.yml):
`if: always` drains after an engine error, then `teardown:` runs before
environment shutdown (#409).

The [session cascade example](session-cascade-example/) demonstrates inherited
seeds, signed-out opt-out, and named flow selectors. It is validated offline;
execution requires a browser and operator-provided application inputs. (#548)

The [response outputs example](response-outputs-example/duhem.yml) asserts
`api/call`'s declared `status`, `headers` and `body_bytes` (decoded payload
bytes) against a local HTTP server in
`crates/duhem-runtime/tests/response_outputs.rs`. (#603)

## Self-verification suites — Duhem's dogfood

The [keyboard and focus example](keyboard-focus-example/duhem.yml)
demonstrates `ui/focus`, `ui/press` and `expected: focused | not_focused`,
including a visible-but-unfocused negative control. It is executed against
a local browser fixture in
`crates/duhem-runtime/tests/keyboard_focus_smoke.rs` by browser CI. (#580)

The [iframe example](iframe-example/duhem.yml) demonstrates named and
inline frame locators, assertions and interactions. It is validated
offline and executed against a two-origin browser fixture in
`crates/duhem-runtime/tests/frame_smoke.rs` by browser CI. (#568)

The [geometry example](geometry-example/duhem.yml) reads `ui/extract`
`field: rect` and `style:` with positive and negative controls, including a
frame-relative rect. It is validated offline and executed against a local
fixture in `crates/duhem-runtime/tests/geometry_smoke.rs` by browser CI. (#580)

The [text geometry example](text-geometry-example/duhem.yml) checks the
rendered label, its line count and clipping, and its alignment across two
routes using an inclusive tolerance. Browser CI runs the same VD against a
passing pair and independent failing controls. (#747)

The [emulate example](emulate-example/duhem.yml) demonstrates `ui/emulate`
viewport and color-scheme emulation with a sibling check that proves defaults
are restored. It is validated offline and executed against a media-query
fixture in `crates/duhem-runtime/tests/emulate_smoke.rs` by browser CI. (#580)

The [history example](history-example/duhem.yml) demonstrates `ui/back` and
`ui/forward` over real browser history, including same-document entries and the
no-entry case. It is validated offline and executed against a local fixture in
`crates/duhem-runtime/tests/history_smoke.rs` by browser CI. (#580)

Real VDs that gate this repo's CI. Bigger, multi-step, and pointed at a
real system stood up by `provision:` hooks. This is what production
Duhem usage looks like — and, being Duhem-on-Duhem, it catches
*regressions* in the shipped tool, which is why it self-gates here.

| Directory | Drives | Real target | Spec |
|-----------|--------|-------------|:----:|
| [`duhem-cli`](duhem-cli/) | The shipped `duhem` binary via `cli/invoke` — its black-box command-line contract | the `duhem` build under test | #148 |
| [`duhem-dashboard`](duhem-dashboard/) | The `duhem server` web surface — embedded SPA + JSON API + live SSE — over a real run's evidence | a dashboard server on `:7878` (`up:`/`down:` hooks) | #148 |
| [`db-task-state`](db-task-state/) | `db/seed` + `db/query` — asserts a task-lifecycle fact that lives in **database state** | a seeded DB (`up:` hook) | #101 |

## Where product VDs live

These are *Duhem's own* VDs. A VD that verifies a **product** lives
co-located in that product's repo under a `.duhem/` suite (epic #225),
self-gated in its own CI.
The drop-in skeleton for a new product repo is
[`templates/product-repo/`](../templates/product-repo/); the shape is
[`docs/duhem-spec.md`](../docs/duhem-spec.md) §10.1 Pattern D.

The [console observation example](observe-console-example/duhem.yml) asserts complete page-error capture and a known console error against a real fixture.
