# Independent interface parity audit

**IN PROGRESS · 2026-12-05**

Duhem's independent inventory retains all 280 original rows, including supporting operations outside the denominator. The lane comparisons use their own units of scope and evidence. Semon’s self-audit comparison is the only lane comparison still open. [Merged parity rubric, lines 1–21](https://github.com/onsager-ai/onsager/blob/2c39f23998f2791613e839f8808faf8efacdda67/docs/interface-parity.md#L1-L21)

## Scope and scoring

The rubric asks for implemented / in-scope by interface. None of the seven inventories has a registry establishing the full denominator. For each product we reconstructed it from the union of distinct first-party user outcomes in the pinned entry points. Aliases and closely grouped variants count once in the independent inventory. Each scoped outcome starts in all four denominators. A missing adapter stays in scope unless an explicit scoped registry exception can be cited, or the outcome itself is outside the user-facing inventory. Zero scoped registry exceptions were demonstrated at the inspected pins. The product-level absence, pause and delegation notes below are descriptive. A reviewed registry exception could change future denominators. Perrow live is 0/0 because the prototype has zero live product operations. Hayek's maintenance scripts and AWB version metadata still have their original evidence rows.

The last column of each independent matrix gives the cell classifications in CLI / MCP / HTTP / UI order. **P** is a direct implementation of the row's named outcome at the pin. A P can still fail IP-02, IP-03 or IP-05. **S** is a reduced scope, subset or projection of that outcome. **A** is no corresponding first-party operation located at the pin, including delegated and supporting steps. **U** means the corresponding source entry point or mapping remains unresolved. **X** excludes a whole inventory row as metadata, supporting machinery or maintenance outside the product user scope. **D** is demo execution with sample state. Only P enters the numerator. Runtime availability is evaluated separately. A version banner, source handler, green job or unauthenticated response proves only the specific observation described alongside it.

Read the final score column when it differs from original row prose. The Kirzner crosswalk verified several revisions to the original classifications, listed in the lane comparison.

Ostrom and Semon's original descriptive cells previously counted summaries and projections as present. The added classifications identify the exact downgrades. A dedicated view can implement its own read. Summary counts, sampled/fixed subsets, linked-control wiring and incidental views of the same data receive S when the underlying named operation is wider. Ostrom's liveness probe and Semon's Viewer shell metadata are retained as supporting rows outside the coverage denominator. Operator and machine calls remain where an exposed entry point carries out a product outcome. Ostrom includes its own private socket HTTP. Semon includes local Viewer, receiver Viewer and push protocol where applicable and preserves their different authorization boundaries. This census is pinned-source evidence. No builds, product tests, authenticated actions or product writes were run for reconciliation.

| Product | CLI | MCP | HTTP API | UI | Duhem reconstructed source scope |
| --- | ---: | ---: | ---: | ---: | --- |
| Agent Workbench | 24/24 | 0/24 | 0/24 | 0/24 | 24 substantive CLI actions. This independent four-column census counts the missing UI across all 24 scoped operations. The lane’s final UI scope is 0/0. Version and externally owned screens are excluded from the numerator. |
| Hayek | 0/14 | 0/14 | 0/14 | 14/14 | 14 source-backed reader or owner outcomes. Five decision outcomes depend on delegated controls absent from the exact owner bundle. Four maintenance tools are outside scope. The lane reports 0/0 for each interface. |
| Kirzner | 27/65 | 0/65 | 46/65 | 21/65 | 65 grouped independent product outcomes. MCP absent. Lane denominator comparison below. |
| Perrow | 0/0 (N/A) | 0/0 (N/A) | 0/0 (N/A) | 0/0 (N/A) | Live product scope is empty. The six independent rows and the eight lane outcomes are demo coverage only. |
| Tolmap | 18/29 | 7/29 | 15/29 | 16/29 | 29 grouped analysis and library outcomes. React product UI exists. The separate hosted/curated plans do not confer deployment credit. |
| Ostrom | 49/84 | 2/84 | 78/84 | 31/84 | 84 of 85 retained rows. Exclude probe-only liveness. Include callable operator/owner functions, local socket HTTP, and first-party dashboard. |
| Semon | 37/51 | 13/51 | 29/51 | 12/51 | 51 of 52 retained rows. Exclude shell chrome metadata. Include Viewer, ASI and machine protocol product actions. UI development is paused, existing pinned Viewer still scored. Ostrom displays delegated projections. |

Each cell below gives **partial or projected / absent / unverified** within the scored denominator. All-four direct counts only rows with four P cells. Matching behavior and all six rules require separate evidence. Perrow live contributes no scoped cells.

| Product | CLI | MCP | HTTP API | UI | All four direct |
| --- | ---: | ---: | ---: | ---: | ---: |
| Agent Workbench | 0/0/0 | 0/24/0 | 0/24/0 | 0/24/0 | 0 |
| Hayek | 0/14/0 | 0/14/0 | 0/14/0 | 0/0/0 | 0 |
| Kirzner | 2/36/0 | 0/65/0 | 4/15/0 | 11/33/0 | 0 |
| Perrow | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0 |
| Tolmap | 5/6/0 | 3/19/0 | 6/8/0 | 7/6/0 | 2 |
| Ostrom | 7/28/0 | 11/71/0 | 2/3/1 | 16/34/3 | 2 |
| Semon | 1/11/2 | 1/37/0 | 2/17/3 | 4/17/18 | 3 |

## Rule-by-rule findings and fix plans

IP-01 covers a registry for capabilities, schemas, arguments, help and permissions plus generated interfaces. IP-02 compares names, parameter shapes, structured error codes and authorization. IP-03 derives the actual caller from a verified credential or authenticated registered session/thread and rejects actor arguments. IP-04 is the CI missing-interface gate with scoped registry exceptions. IP-05 covers machine-readable results, actionable errors and audit events for every mutation with verified actor, capability and interface. IP-06 generates CLI help, MCP descriptions and API references from the registry.

The evidence matrices are the gap register. For each **A** the proposed closure is an adapter for the row's named capability, or a registry exception recording the affected interface, capability and reason, subject to lane review. For **S**, restore the missing scope named in the cell or keep the existing limited projection under its own capability entry. For **U**, the lane should trace the actual dispatch path and prove correspondence at the pin before changing the score. For **P**, the CI plan below still applies. For each applicable contract, compare success, invalid arguments, unauthenticated and forbidden cases, structured error code and remedy, and for writes verify the audit event identifies the credential-bound actor, capability and originating interface. Existing retained tests cover subsets described below. The fix plans are Duhem proposals.

### IP-01 and IP-06

| Product | Finding at pin | Proposed closure |
| --- | --- | --- |
| AWB | Separate npm help and installed dispatch tables, handwritten reference and no generated remote surfaces. `bin/awb.mjs:15–36,103–176`, `skills/workbench-setup/scripts/workbench.mjs:2863–2968`, `docs/reference.md:522–552`. | Start with the 24 operation definitions and use them for both local launchers and reference. Record reviewed local-only boundaries before expanding remote access. |
| Hayek | Builder generates documents/navigation/manifest. Decision bindings and upstream API are independently authored. `scripts/build_portal.py:623–643,704–732`, `scripts/portal_decisions.js:28–46,132–165`. | Define reader actions and the approved Ostrom integration in shared definitions with the lane, generate applicable reference, and document which browser actions and external operations warrant scoped exceptions. |
| Kirzner | Shared command enum/handler, separate CLI dispatch, Axum routing, frontend actions and authored docs. `src/model.rs:411–556`, `src/main.rs:525–558`, `src/http.rs:245–309`, `frontend/src/store.tsx:17`, `docs/self-hosting.md:55–65`. | Generate dispatch metadata, docs and applicable MCP/HTTP/UI adapters from named business operations, starting at publication and campaign tracking. |
| Perrow | Shared demo helpers in `bridge.html:162–197,247–306`. No live operation registry or generated docs in the pilot tree. | When the approved live preset proceeds, define proposal/deploy/revert inputs once and generate applicable adapters, help and reference. |
| Tolmap | Nine clap-derived tool schemas and shared report dispatch, manual MCP allowlist, independent HTTP/UI and authored docs. `src/mcp.rs:18–34,65–95,122–256`, `src/main.rs:746–815`, `docs/QUERY.md:64–89`, `docs/API.md:98–146`. | Extend the shared query definitions into application adapters and API reference with scoped exceptions for local-only operations. |
| Ostrom | Shared store and M4 policy, independent CLI/MCP/HTTP/UI definitions and authored docs. `src/platform/cli.ts:43–132,634–854`, `src/platform/status-mcp.ts:15–31`, `src/platform/api.ts:119`, `src/platform/dashboard-v2.html:1427,6757`, `docs/platform.md:33–64,156–161`. | Promote capability and permission definitions from the shared store/policy boundary. Generate applicable interfaces and docs for status/decisions first, then the remaining inventory. |
| Semon | Native definitions generate CLI help and MCP descriptions for a subset, separate Viewer catalog and ASI admission, authored HTTP docs. `crates/semon-sessions/src/query.rs:270–369`, `crates/semon-cli/src/main.rs:1279–1365,3365–3410`, `crates/semon-sessions/src/mcp.rs:193–205`, `crates/semon-sessions/src/catalog_warehouse/http.rs:75–137`, `crates/semon-sessions/src/viewer.rs:890–1004,1240–1245`. | Extend the query/ASI definitions to relevant HTTP routes and generated API reference. Record the paused web scope with the lane before proposing changes to Viewer. |

### IP-02, IP-03 and IP-05

| Product | Contract and actor evidence | Results, write log and proposed closure |
| --- | --- | --- |
| AWB | No first-party cross-adapter contract to compare. The invoking OS UID, file permissions and R2 credentials govern local effects, and run-once checks registered T3 lineage. Escalation source thread and pilot IDs are supplied metadata. See the installer/parser and per-operation anchors below, especially `run-once.mjs:20–93,96–142`, `escalate.mjs:36–100`, `pilot.mjs:48–97`. | Optional JSON and YAML coexist with free-form text/errors. Two of 14 inventoried mutating/execute commands emit AWB structured success events, both pilot operations, without verified caller attribution. Define output and corrective codes for scoped operations, use the verified OS or registered actor where applicable, and log writes at the actual operation. |
| Hayek | Access supplies owner identity and Ostrom authorizes owner actions. Adopt/approve labels differ, and follow-up narrows defer notes. Target ID and action travel as arguments. `scripts/portal_decisions.js:28–46,66–92,132–165,221–229`, Ostrom `src/platform/dashboard.ts:179–234`, `src/platform/m4-control.ts:263–290`. Public reads and native local actions have no write-audit events. | All four decision UI actions have source evidence of successful downstream auditing and origin, not independently exercised authenticated outcomes. UI collapses some non-auth errors. Preserve the existing attribution and expose stable error codes and recovery. Verify success, forbidden, invalid note and failure outcomes across the real authorized owner UI and Ostrom path. Ostrom `src/platform/store.ts:2130–2173` and `src/platform/m4-decision-cors.test.ts:172–208`. |
| Kirzner | CLI publication-status returned `attempts`, loopback HTTP returned `items` and `workspace_revision`. The pin separates bearer scope, business mutation actor and local-owner policy. Credential routes derive owner actor. Token `--actor` names a future token subject and does not authenticate its issuer. `src/http.rs:321–398,436–487,984–1017`, `src/credentials/http.rs:228–329`, `src/credentials/store.rs:208,538`. | Business audit is not established for every mutation, and status-only or message-only errors remain. Standardize workspace/publication envelopes and remediation, bind each allowed mutation to the verified issuer, and extend the existing credential/prefill evidence into per-interface business audit. |
| Perrow | Sample domain selector and Agent preview feed the same review with different allowed inputs. Agent buttons change a display label, no authenticated actor. `bridge.html:146–197,257–280`. | In-memory status and one saved profile do not constitute a durable write log. For any authorized live preset, reuse verified Ostrom approval context, pin the exact target/revision/prior state, and use typed outcomes/errors and brokered audit references. Pilot changes remain browser-local. |
| Tolmap | CLI/MCP share execution for selected queries, but comparison MCP forces report-only and omits thresholds. HTTP comparison uses retained commits. The personal HTTP Host/JSON boundary supplies no verified per-caller identity. `src/mcp.rs:122–127,185–188`, `src/main.rs:280–328`, `src/service/personal_web.rs:98–179,961–963`. | CLI exit/stderr, MCP `isError` text and HTTP codes differ. Write progress preserves job state without verified actor/interface evidence. Align the query and comparison contracts and build credential-bound attribution and write records into applicable library mutations. `src/service/error.rs:72–93`, `src/service/personal_web.rs:377–714`. |
| Ostrom | Status MCP is OAuth `status:read`; list narrows to pending decisions and verify accepts audit ID only. Some socket self actions trust `callerThread` arguments and legacy answer/supersede accept attestation. M4 uses verified owner identity, origin and actor-bound confirmation. `src/platform/status-mcp.ts:15–31,84–138`, `src/platform/api.ts:336–396,439–445,778`, `src/platform/m4-write-policy.ts:93–126`. | M4 and goal-self audit are positive subsets. CLI optional JSON, MCP JSON-in-text, socket optional codes and generic UI failures diverge. Preserve M4 checks, bind caller to verified thread at ingress, harmonize capability arguments and error remediation, and extend attributable write logs to policy/budget/lane/friction and rollup mutations. `src/platform/m4-control.ts:296–329,358–410,554–557`, `src/platform/store.ts:2701–2719`. |
| Semon | Native queries reuse dispatch but CLI aliases and Viewer pagination/scope differ. Local process identity, Viewer token/cookie and enrolled-machine token each govern different entry points. ASI durable add uses local author context. `crates/semon-cli/src/main.rs:2779,3164–3189`, `crates/semon-sessions/src/viewer.rs:734–832,1067–1160`, `crates/semon-push/src/serve.rs:810–975`. | ASI typed errors and manage-snapshot credential audit are positive subsets. Native MCP JSON-in-text, generic Viewer responses, and handler-level push logs leave successful, caller-attributed writes incomplete. Align native and HTTP query contracts where they represent the same outcome, return actionable refusals, and add comparable write records for enrolled push and applicable local/admin mutations before claiming parity. `crates/semon-sessions/src/mcp.rs:220–236`, `crates/semon-sessions/src/viewer.rs:837–859,2034–2055`, `crates/semon-push/src/serve.rs:883–889,952,969,1021–1052`. |

An OS UID or origin boundary demonstrates only the actor information actually checked or carried forward. Argument fields identifying hosts, goals, audit records, row keys or token subjects are resource/input data. A record showing state was changed, including a receipt or read-back, is weaker than an attributable audit event. A UI using an audited backend can inherit the backend's verified write evidence where originating interface is established.

### IP-04 and retained CI coverage

No pinned workflow demonstrates the merged requirement to fail CI for missing interfaces unless a registry exception is present. IP-04 triggers on operations exposed in CLI, MCP or HTTP. For Hayek's current user scope no first-party operation triggers that gate, and Perrow has no live product scope. The proposed gate should enumerate registry inputs and require adapter availability or an exception. Reuse the tests below for IP-02, IP-03 and IP-05 behavior. Each run listed was checked by exact head via GitHub job metadata, with test claims limited to pinned workflow and retained test source.

| Product | Retained checks and gap |
| --- | --- |
| AWB | Five jobs passed, including validate on three OSes. `tests/awb.test.mjs:704–729` checks npm subcommand help against the installed launcher. `.github/workflows/ci.yml:18–43,76–81` exercises package/install and hooks. Expand from package parity to capability coverage as scope is approved. [CI 47330270208](https://github.com/onsager-ai/agent-workbench/actions/runs/47330270208) |
| Hayek | `build-and-test`, `duhem-gate` and `publish-site-dist` passed. `test_feed_and_report_share_with_their_audience` and `test_decision_status_is_internal_to_owner_and_legacy_builds` at `tests/test_dual_build.py:126–167,412–457`. Workflow `.github/workflows/portal.yml:24–37,70–112` and `duhem/portal-gate.vd.yml:5,191,228,266,303` cover builds and legacy browser journey. Cover actual decision contract and published scope in a future gate. |
| Kirzner | Four jobs passed, including `build-and-test`, `browser-journey` and `duhem-release-gate`. `cli_mark_posted_records_and_repeats_owner_publication_evidence` and `cli_mark_posted_rejects_invalid_url_nonapproved_and_missing_channel` are CLI-specific at `tests/campaigns_track.rs:993,1038`. Separate HTTP tests are in the same file at 30, 451 and 1139. The retained video publication lifecycle explicitly compares the HTTP items with the CLI attempts array; differing envelopes and filters remain visible in `tests/publish_handoff.rs:533–601`. Add same-row CLI/HTTP/UI name, payload, authorization and error assertions and cover applicable MCP scope. [Workflow .github/workflows/checks.yml:35,47–52,77–89](https://github.com/onsager-ai/kirzner/blob/a6fb14e43f1c52cac1c0c888a596a618c9b82621/.github/workflows/checks.yml#L35-L89) · [CI 47342333486](https://github.com/onsager-ai/kirzner/actions/runs/47342333486) |
| Perrow | Zero runs returned for the pilot pin and no workflows in that tree. For a real proposal/deploy/revert preset, cover the admitted and refused approval cases and the recorded prior-state revert in the planned gate. |
| Tolmap | Rust and personal-library/browser journey passed. 12 of 13 jobs succeeded, and the on-demand churn diagnostic skipped. `stdio_tools_return_the_cli_report_bytes` and `debt_series_returns_the_cli_report_bytes` at `tests/mcp.rs:134–397,411–443` test schema, flags, invalid queries and selected response bytes. Bindings CI and separate pipeline output parity do not cover application capability availability. Extend selected CLI/MCP checks to HTTP/UI. [CI 47517459487](https://github.com/onsager-ai/tolmap/actions/runs/47517459487) |
| Ostrom | `preflight`, `check` and `pwa-gate` passed. `src/platform/m4-decision-cors.test.ts:95,125,146,172` covers allowed origin, owner authorization, correct action route and retained client origin for owner deferral. `.github/workflows/ci.yml:55–82,96–127` runs the general test and populated browser gates. Add shared tests for named decisions, lane/goal coverage and attributable audit across applicable adapters. [CI 47522258199](https://github.com/onsager-ai/ostrom/actions/runs/47522258199) |
| Semon | Rust CI finished with four successful jobs including ASI DuckDB and fmt/clippy/test. Release CI passed its builds, with Fast UI and Duhem /manage jobs skipped at this head. Native CLI/MCP test names include `semon_query_pins_every_tool_and_writes_only_its_cache` and `semon_mcp_speaks_the_protocol_and_serves_every_tool` (`crates/semon-cli/tests/agent_surface.rs:478,738`). `viewer_asi_routes_enforce_admission_and_worker_boundaries`, `cli_and_mcp_search_and_view_native_fixture_text` and `cli_sql_json_tsv_and_typed_errors` are at `crates/semon-cli/tests/asi_surface.rs:472,595,1003`. Make applicable Viewer and admitted HTTP comparisons explicit in the gate. [Rust CI 47521533979](https://github.com/onsager-ai/semon/actions/runs/47521533979) · [Release CI 47521533976](https://github.com/onsager-ai/semon/actions/runs/47521533976) |

## Independent inventories

## Agent Workbench · a7d4e22f94f2dfc3589fc6198ac1bcf3d86591dd

The remote main pin and installed CLI/launcher all indicate version 0.2.69. The two executable names resolve to the same public CLI, with differences between standalone and installed bootstrap behavior. Version agreement leaves a byte-for-byte source-to-installed mapping unverified. Short script paths resolve under skills/workbench-setup/scripts/. Pinned CI passed. [AWB pinned source](https://github.com/onsager-ai/agent-workbench/tree/a7d4e22f94f2dfc3589fc6198ac1bcf3d86591dd) [AWB CI](https://github.com/onsager-ai/agent-workbench/actions/runs/47330270208)

All names below are prefixed `awb`. The local execution principal is the OS user. The default home is OS-derived, while selected commands accept `--home` as a filesystem target. File access, Git/GitHub permissions and host policy apply where called for below. Common installed parser and stderr/exit behavior at `workbench.mjs:2885–2941,2971–3033` and npm wrapper at `bin/awb.mjs:38–74,103–176`. Common installed failures exit 1 and parse failures exit 2; explicit exceptions appear in the matrix.

| Capability | CLI name, arguments, result, errors, permissions | MCP | HTTP API | UI | CLI / MCP / HTTP / UI |
| --- | --- | --- | --- | --- | --- |
| Bootstrap | `setup [--home PATH] [--skills-cmd CMD]` installs/refreshed skills then applies setup through npm entry. Child exit propagates, malformed command produces text. Requires writable target and tool/package access. Installed launcher body reports already installed with refresh instructions instead. `bin/awb.mjs:136–165`, `workbench.mjs:3015–3020` | — | — | — | `P / A / A / A` |
| Apply global setup | `install [--home PATH] [--antigravity [--workspace PATH]]`. Text, transactional managed settings changes, conflict errors, selected-home write permission. `workbench.mjs:2128–2366,2736–2823,2929–2930` | — | — | — | `P / A / A / A` |
| Refresh setup | `update [--home PATH] [--skills-cmd CMD]`. Text/subprocess output. Needs same local permissions and skills access. Mixed-version error points to `awb install`. `workbench.mjs:2623–2684,2971–2976` | — | — | — | `P / A / A / A` |
| Inspect setup | `status [--json] [--verbose] [--home PATH]`. Structured report with `--json`, readable diagnostics and remediation in text. Local state access. `workbench.mjs:2373–2529` | — | — | — | `P / A / A / A` |
| Inspect lanes | `lanes [--cwd PATH] [--json]`. PRs and worktrees, optional JSON, bad path tells operator to cd or use `--cwd`. Local Git and existing `gh` access. `lanes.mjs:8–31,73–95` | — | — | — | `P / A / A / A` |
| Trust installed hooks | `trust [--home PATH]`. Local confirmation/settings write, status text, setup error with recovery command. `workbench.mjs:2106–2125`, `cli.mjs:7` | — | — | Host Codex also offers native `/hooks` (external UI, different interaction), `docs/reference.md:81` | `P / A / A / A` |
| Remove managed setup | `uninstall [--home PATH] [--antigravity [--workspace PATH]]`. Text and no-op where setup absent. Local write access; ownership checks for workspace hook removal. `workbench.mjs:2540–2621,2736–2823,3011–3014` | — | — | — | `P / A / A / A` |
| Inspect effective Worker configuration | `workers [--cwd PATH] [--home PATH]`. YAML; missing configuration tells operator to distribute orchestrate-harnesses. Local config and repo read. `workbench.mjs:1322–1326` | — | — | — | `P / A / A / A` |
| Preview prune | `prune [--repo PATH] [--json]`. Candidate/skip reason in text/JSON. Local Git and existing `gh` access; failure from either exits 1. `prune.mjs:15–44,109–132,163–188` | — | — | — | `P / A / A / A` |
| Apply prune | `prune --apply [--repo PATH] [--json]`. Text/JSON removed/skipped reasons; same reads plus local worktree/ref writes, eligibility/in-use checks. `prune.mjs:109–166,179–188` | — | — | — | `P / A / A / A` |
| Read thermal sensor | `ops thermal now`. Text degrees and sensor; Linux and sensor access; unsupported guidance, usage/platform exit 64/69. `ops.mjs:39–52`, `thermal:29–61` | — | — | — | `P / A / A / A` |
| Inspect thermal logger | `ops thermal status`. Text sensor/service/log age and linger or unavailable reasons. Linux. `ops.mjs:39–52`, `thermal:204–226` | — | — | — | `P / A / A / A` |
| Run under thermal guard | `ops thermal gate [--max-seconds N] -- CMD …`. Child output/exit, bounded execution and lock/sensor prerequisites, thermal stop exit 75. Invoking user’s command permissions. `thermal:64–131`, `ops.mjs:43–52` | — | — | — | `P / A / A / A` |
| Install logger | `ops thermal install`. Text, Linux sensor/user systemd, local service/config writes; service-unavailable reason. `thermal:169–190`, `ops.mjs:43–52` | — | — | — | `P / A / A / A` |
| Uninstall logger | `ops thermal uninstall`. Text, Linux user service/config authority. `thermal:193–202`, `ops.mjs:43–52` | — | — | — | `P / A / A / A` |
| Execute authorized registered job | `ops run-once <job-id>`. Linux systemd/cgroup and matching host, expiration, T3 parentage, Worker tier. Foreground child status or text identifying unavailable, already claimed, or failed job. `workbench.mjs:2999–3008`, `run-once.mjs:20–93,96–142` | — | — | — | `P / A / A / A` |
| Format escalation | `escalate --kind decision\|blocker\|alert --summary TEXT [--option LABEL …] [--deadline UTC] [--lane LANE] [--source-thread ID] [--re ID] [--home PATH] [--json]`. Local policy determines recipient; source thread defaults from environment and can be set as unverified formatting metadata. Structured target/payload/message optional. Explicit validation and unsupported-send guidance. `escalate.mjs:8–23,36–100,116–166` | Downstream native `t3_thread_send` actually sends, with its own identity and permissions | — | — | `P / A / A / A` |
| Record pilot dispatch | `pilot dispatch UUID --attempt-n N --job-kind KIND --tier TIER --model MODEL --est-min positive\|null --lane LANE [--parent-thread-id ID] [--child-thread-id ID --child-run-id ID]`. JSONL operation record with host/time; identifiers validated for shape/relationship of argument presence. Local state write. Bad inputs emit reason and usage with exit 2. `pilot.mjs:48–75,87–97` | — | — | — | `P / A / A / A` |
| Record pilot handback | `pilot handback UUID --attempt-n N --outcome OUTCOME [--failure-reason REASON] [--verdict VERDICT] [--sha SHA] [--wall-clock-ms MS]`. Same local permission/error contract. `pilot.mjs:48–57,76–97` | — | — | — | `P / A / A / A` |
| Upload share | `share put FILE`. JSON id, signed URL, digest and size; 50 MB cap, readable regular file, credential config requires current UID and protected modes. Text on error. `share.mjs:14–50,145–173,197–244` | Native attachments are an external tool with different custody and IDs | Consumes signed R2 PUT | — | `P / A / A / A` |
| Download share | `share get URL_OR_ID [--out PATH]`. JSON id/path/digest/size, R2 bearer URL or configured credentials, hash verification before creating a new local file. Text on error. `share.mjs:96–128,163–244` | — | Consumes R2 GET. Signed URL supports direct external GET, without AWB’s file/digest handling | — | `P / A / A / A` |
| Dry-run policy | `rules test --action NAME --fixture demo --repo PATH` reads repo config. Text decision, rationale and provenance, or unmatched action. Validation and usage on stderr, exit 2. `rules-test.mjs:3–37,40–78`, `workbench.mjs:2988–2995` | — | — | — | `P / A / A / A` |
| Evaluate advisory choice | `decide` reads a JSON item or array from stdin, returns JSON array. Configured provider authority, stdout/stderr separation, invalid input message and exit 1. `decide.mjs:14–47,61–119,122–137` | — | Uses configured provider as downstream service | — | `P / A / A / A` |
| Report triage | `triage report` reads local seven-day audit. Text rows or private-audit error, usage exit 2. `prompt-triage.mjs:115–153` | — | — | — | `P / A / A / A` |
| Read version | `version` or `--version`. Text, no actor-sensitive permission. There are two version sources. `bin/awb.mjs:85–94`, `workbench.mjs:2983` | — | — | — | `X / X / X / X` |

- Structured CLI success data **9/24** by accepting YAML and optional JSON (status, lanes, workers, both prune actions, escalation, both share actions, decide). Pilot has durable structured events but returns only an exit status. Raw text error and usage contracts predominate. Examples of corrective text are bootstrap, mixed-version update, lanes, and unsupported R2/thermal prerequisites. Unexpected subprocess and transfer failures can remain generic. No common structured error contract.
- For 14 mutating or command-executing rows (setup, install, update, trust, uninstall, prune apply, thermal gate/install/uninstall, run-once, both pilot operations, both share operations), **2/14** show a structured AWB operation event per successful invocation (pilot only). Pilot records host/time/event, with caller-supplied attempt identifiers, and no authenticated actor. The thermal kill log records trips, and run-once creates a one-time claim, with child output through systemd. Setup snapshots/backups are configuration ownership state. Neither is a general per-command actor/outcome audit. R2 and OS auditing outside product source are unknown. No authenticated delivery occurs in `escalate`. Its source field and the pilot IDs can be supplied as metadata; run-once derives its authority from T3 lineage, and R2 operations use credentials. A distinct authenticated application actor model does not apply to general local filesystem utilities.
- AWB also has a native hook adapter for Claude, Codex and Antigravity. It manages prompt/tool effects through installed harness configuration, accepts native events, resolves local or observed T3 context, and emits hook JSON. Browser calls and denials have dedicated local audit paths. They do not establish coverage for arbitrary successful writes. See `skills/orchestrate-harnesses/scripts/policy-hook.mjs:1447–1535,2212–2359,2529–2530,2631–2686` and `docs/reference.md:81–118,168–185`. `gate` and logger wiring call the internal shell `watch` runner directly, outside the public `awb ops thermal` allowlist (`ops.mjs:43`, `thermal:133–168,227–234`). The Expo starter and branding assets are distributed templates/assets, outside the AWB UI denominator.
- The audit located zero registries that generate all four surfaces and their docs. The npm CLI has its own dispatch/usage, installed CLI has a separate names/help table, several subcommands implement their own parsing, and text docs are authored (`bin/awb.mjs:15–36`, `workbench.mjs:2863–2968`, `docs/reference.md:479–541`). The inspected CI has no four-interface parity check. CI covers CLI package/install and retained behavior on three OSes (`.github/workflows/ci.yml:18–43,76–81`). CLI help consistency has a retained check (`tests/awb.test.mjs:704–729`).
- Running probes were `awb --version`, `agent-workbench --version`, both help invocations, subcommand help, `awb status --json` (report keys only, installed and available release 0.2.69), `awb lanes --cwd PATH --json` (keys note, pullRequests, worktrees), `awb ops thermal now/status` (sensor and active logger metadata), and an unknown-command parser call (stderr usage, exit 2). No transfers, config changes, approvals, telemetry append, provider calls or job launches were used.

## Hayek

Hayek serves static reports. The browser handles presentation and local actions, an access gateway handles owner sign-in, and Ostrom supplies application decision reads and writes. Artifact metadata associates the three audience builds with source `37af31d725ce86faa18f7b5aac94dd583c4b9687`. The authenticated live edge response and edge revision remain unverified. In this section B denotes `scripts/build_portal.py`, D denotes `scripts/portal_decisions.js` and S denotes `scripts/portal_share.js`. E denotes the restricted edge configuration (lines 34–41) and worker (62–118,155–252). The numbered anchors map to those files at their restricted pins.

| Capability | CLI | MCP | HTTP API | UI, arguments, error and permission | CLI / MCP / HTTP / UI |
| --- | --- | --- | --- | --- | --- |
| Build static distributions (maintenance) | Local builder selects audience, output and base path. It writes files and reports syntax and path validation errors. It requires source read and destination write access. B:1307–1369,1398–1463 | — | — | — | `X / X / X / X` |
| Verify public bundle (maintenance) | Accepts public bundle plus optional source and owner bundle paths. Returns JSON summary and validation diagnostics. Local reads. Verification script:288–304 | — | — | — | `X / X / X / X` |
| Crawl deployment gate (maintenance) | Accepts base address, access-gateway configuration, optional route/asset/exposure probes, and an evidence destination. Returns JSON verdict and counts. Network read and local write. Deployment gate:322–344 | — | — | — | `X / X / X / X` |
| Verify browser journey (maintenance) | Accepts distribution path, Duhem executable and scenario plus evidence destination. Returns JSON summary, verdict and evidence. Requires local files and Chromium. Journey gate:130–179 | — | — | — | `X / X / X / X` |
| Browse briefing index | — | — | Static GET/HEAD for public and owner indexes | Audience-specific list using date, title and metadata. Public eligibility is explicit, owner access is gated, and empty results have a message. B:738–817,1289–1304 | `A / A / A / P` |
| Read briefing | — | — | Static GET/HEAD for document | Item opens HTML with navigation. Audience gate is inherited and missing entries provide a way back to the list. B:104–107,1119–1173,1420–1444 | `A / A / A / P` |
| Browse research library | — | — | Static GET/HEAD for owner library | Owner-gated library and archive navigation. B:76,750–771,1276–1286,1330–1331 | `A / A / A / P` |
| Read research brief | — | — | Static GET/HEAD for canonical document | Rendered analysis and figures. Eligible material may appear publicly and owners may see source links. B:120–122,1119–1173,1289–1304 | `A / A / A / P` |
| Filter briefing list | — | — | N/A client-side | Audience/status filters operate on the loaded list and update the empty state. B:561 onward,758–782,812–815 | `A / A / A / P` |
| Share report URL | — | — | N/A client-side | Canonical URL and title go to the native share sheet where supported. Cancellation is handled and errors offer copying. B:675–692,1145–1146 and S:2–13,49–69 | `A / A / A / P` |
| Copy report URL | — | — | N/A client-side | Copies the canonical URL, with manual selection as recovery. Recipient access follows the original page policy. B:675–692 and S:73–96 | `A / A / A / P` |
| Install portal as PWA | — | — | Static GET/HEAD for manifest and icons | Browser installation when supported. Manifest specifies scope, start URL and standalone mode. Owner assets inherit access controls. B:623–643,1226–1249 | `A / A / A / P` |
| Sign in to owner access | — | — | Delegated Cloudflare Access | The browser follows an authentication redirect. Identity is supplied by the access gateway. B:750–755 and E | `A / A / A / P` |
| Read/refresh decision status | — | — | Delegated Ostrom decision read, JSON | The report supplies the decision target, the browser applies the session, and failures offer sign-in or retry. D:28–59,66–92,114–129 and B:704–718,795–808,1147–1149 | `A / A / A / P` |
| Adopt decision | — | — | Delegated Ostrom confirmation and approve resolution | Pending decision requires the verified owner and matching confirmation. D:6–10,28–46,82–93,132–165,212–215 | `A / A / A / P` |
| Defer decision | — | — | Delegated Ostrom confirmation and defer resolution | Same pending-decision permission and confirmation rule. D:6–10,82–93,132–165,212–215 | `A / A / A / P` |
| Reject decision | — | — | Delegated Ostrom confirmation and reject resolution | Same pending-decision permission and confirmation rule. D:6–10,82–93,132–165,212–215 | `A / A / A / P` |
| Ask follow-up | — | — | Delegated Ostrom defer with a tagged note | Requires nonblank trimmed text. The tagged note leaves less room than the underlying server input limit. The UI displays a follow-up state from the deferred result. B:723–732 and D:66–71,221–229 | `A / A / A / P` |

- Four document actions, one PWA action, one access flow and five Ostrom decision actions account for the 11 HTTP-involved rows. The other three run in the browser. Five user rows consume structured Ostrom JSON and one uses a structured static manifest. Three of four maintenance actions produce JSON audit evidence. The build writes rendered files.
- Adopt maps to approve and follow-up uses a narrower defer contract. Ostrom accepts additional note or answer inputs and offers a separate retract action. Verified Access identity and origin policy come from ingress, while the request names the target and action. The UI offers retry or sign-in for offline/access failures and renders other backend failures generically. See Ostrom's pinned src/platform/dashboard.ts:179–234 and src/platform/m4-control.ts:263–290, plus D:28–46,149–163.
- Source establishes a downstream commit audit for 4/4 owner decision writes. Ostrom records actor attribution, action evidence, timestamps and client origin with the decision and outbox in one transaction. The origin is policy-derived at ingress. Browser-local clipboard and install state have no server write audit. The audit did not exercise live success, refusal or challenge cases. [Ostrom store transaction](https://github.com/onsager-ai/ostrom/blob/93c2c6d0c1055d5248f2fa72fb670f5893d64c15/src/platform/store.ts#L2130-L2173) [Ostrom retained origin test](https://github.com/onsager-ai/ostrom/blob/93c2c6d0c1055d5248f2fa72fb670f5893d64c15/src/platform/m4-decision-cors.test.ts#L172-L208)
- Static assets and navigation derive from authored source. Decision mappings, API contracts and docs use separate definitions. Pinned CI passed audience builds and gate checks, and retained tests cover sharing and decision markup. The legacy browser journey covers 360, 390 and 1280 px. Authenticated owner decision contract parity was unverified. Restricted anchors include the portal workflow at lines 24–37 and 70–112, dual-build tests at 126,323,412,458, and the portal journey definition at 5,191,228,266,303.
- Public HTML and the manifest returned 200, and the unauthenticated owner page redirected to Access with 302. The edge source checks token signature, issuer, audience, expiry and owner identity for private documents and handles access, missing content, method and server errors. No authenticated document, decision read or write, browser rendering, or exact edge deployment SHA was independently verified. The local builder help reflected the pinned builder options, and the probe did not run the build.
- The Hayek lane uses an empty denominator for every interface. Duhem includes the browser outcomes in this source inventory. The comparison below records the scope disagreement and exact owner-bundle limits.

## Kirzner · a6fb14e43f1c52cac1c0c888a596a618c9b82621

Source shorthand. K = `src/main.rs` CLI usage 24–69, parser 175–337, dispatch 340–362, 370–745, credential/provider handlers 805–1559. H = `src/http.rs` routes 245–309, scope 321–398, local boundary 436–487. M = `src/model.rs:411–556`. C = `src/credentials/http.rs:228–329` and operation handlers from line 385. UI paths are relative to `frontend/src/`. Paths/line refs in this section are at the Kirzner pin.

HTTP workspace mutation below means POST `/api/workspace`, JSON `{expected_revision,command:{type,...}}`. Body fields are those in M. A = owner or allowed agent command and O = owner. Read defaults and O business fallback follow the Host/Origin boundary. HTTP owner bearer also works for business writes, while an accepted no-bearer request is treated as owner. CLI runs with local OS/data access, plus key material/provider credentials when relevant. UI calls the HTTP app with those same server permissions and renders the error message or a local recovery action. Credential API rows instead require owner token/session, with the session/CSRF checks on relevant mutations. A dash in MCP is backed by the pinned executable dispatch, Cargo targets and router. No MCP transport, manifest, server module or generated MCP surface was found.

| Capability | CLI | MCP | HTTP API | UI | Source | CLI / MCP / HTTP / UI |
|---|---|---|---|---|---| --- |
| Read workspace overview | — | — | P GET /api/workspace | P workspace navigation | H:981, store.tsx:4 | `A / A / P / S` |
| Read settings | P workspace settings show [--json] | — | S GET /api/workspace includes settings | P Settings | K:505, H:981, pages/settings.tsx | `P / A / P / P` |
| Save settings | P workspace settings set named partial flags, channels CSV | — | P save_settings(settings), O | P settings form transmits whole settings | K:525, M:421, pages/settings.tsx:45 | `P / A / P / P` |
| Save brief | — | — | P save_brief(brief), A | P accept brief suggestion on handoff | M:424, pages/handoffs.tsx:80 | `A / A / P / S` |
| Create research handoff | — | — | P create_research(context, objective, authorization_scope), A | — | M:427 | `A / A / P / A` |
| Decide opportunity | — | — | P decide_opportunity(opportunity_id, disposition, reason), O | P opportunity disposition dialog | M:432, pages/opportunities.tsx:48 | `A / A / P / P` |
| Create experiment with proposal | — | — | P create_experiment(opportunity_id?, proposal), A | — | M:437 | `A / A / P / A` |
| Start draft experiment | — | — | P create_draft_experiment(opportunity_id, proposal?), A | S opportunity Start sends null proposal | M:441, pages/opportunities.tsx:32 | `A / A / P / S` |
| Revise proposal | — | — | P revise_proposal(experiment_id, proposal), A | — | M:445 | `A / A / P / A` |
| Decide proposal | — | — | P decide_proposal(experiment_id, version, approved, reason), O | P experiment decision form | M:449, pages/experiments.tsx:17 | `A / A / P / P` |
| Prepare execution handoff | — | — | P prepare_handoff(experiment_id, version, context), A | — | M:455 | `A / A / P / A` |
| Attach execution | — | — | P attach_execution(attempt_id, execution_ref), A | — | M:460 | `A / A / P / A` |
| Import execution or task return | — | — | P import_return(payload, original_text?) or import_task_return(attempt_id, payload, original_text?), A | — | M:464–471 | `A / A / P / A` |
| Review task return | — | — | P review_return(attempt_id, return_id, accepted, note), O | P handoff Review | M:473, pages/handoffs.tsx:87 | `A / A / P / S` |
| Reconcile external effects | — | — | P reconcile_effects(attempt_id, return_id, external_effects, evidence), O | P handoff evidence form | M:479, pages/handoffs.tsx:107 | `A / A / P / P` |
| Record experiment action | — | — | P record_action(experiment_id, version, reference, note, self_prepared), A | — | M:485 | `A / A / P / A` |
| Record historical action | — | — | P record_historical_action with completed_at and action fields, A | — | M:530 | `A / A / P / A` |
| Record observation | — | — | P record_observation(experiment_id, action_id, outcome, evidence, comparison, learning), A | — | M:538 | `A / A / P / A` |
| Decide next action | — | — | P decide_next(experiment_id, observation_id, choice, reason), O | P result choice and reason | M:546, pages/results.tsx:51 | `A / A / P / S` |
| Adopt learning | — | — | P adopt_learning(experiment_id, observation_id), O | P result Adopt | M:552, pages/results.tsx:58 | `A / A / P / P` |
| Download handoff and continuation briefs | — | — | P GET /api/handoffs/{id} and /continuation | P two download links | H:1020–1068, pages/handoffs.tsx:139 | `A / A / P / P` |
| File upload and retrieval | — | — | P POST /api/files multipart, GET /files/{id} | — | H:277,291,1069–1117 | `A / A / P / S` |
| List publication platforms | — | — | P GET /api/platforms?content_kind=article/video/all | P Platforms uses all | H:678, lib/articles-api.ts:87 | `A / A / P / P` |
| List and read articles | — | — | P GET /api/articles and /{id} | P Article Radar list/detail using list query | H:693,772, pages/articles.tsx:23 | `A / A / P / P` |
| Import/create article | P article import markdown-path with id and SHA text | — | S POST /api/articles takes title, body_markdown, summary?, tags?, category?, cover? and returns JSON | — | K:343, H:699–771, components/publishing.tsx:17 | `P / A / S / A` |
| Update article | — | — | P PUT /api/articles/{id} same fields, A | — | H:280–283,784 | `A / A / P / A` |
| Delete article | — | — | P DELETE /api/articles/{id}, O | — | H:280–283,817 | `A / A / P / A` |
| Package article | P publish package experiment/version/article/platform/out | — | S POST /api/articles/{id}/package platforms[], A, response includes experiment/revision | — | K:175–254, H:828–852 | `P / A / S / A` |
| Package video | P publish video-package experiment/version/platform/video/title/out plus cover/description/tags | — | — | — | K:175–254 and 350 | `P / A / A / A` |
| Inspect package | — | — | P GET /api/articles/{id}/packages/{platform} | P article package evidence | H:879, lib/articles-api.ts:88, components/publishing.tsx:202 | `A / A / P / P` |
| Read publication status | P publish status --experiment/--attempt/--json; attempts envelope | — | P GET /api/publish/status accepts experiment/attempt, items plus revision | P publishing view; unfiltered HTTP request | K:703–724,1571–1586, H:928–979, lib/articles-api.ts:90 | `S / A / P / S` |
| Record public URL | P publish record experiment/version/package-digest/url; text | — | P POST /api/publish/record experiment_id/version/package_digest/url; action plus revision, O | P manual publication form | K:353, H:935–959, components/publishing.tsx:144–170 | `P / A / P / P` |
| Prepare supervised draft | P publish prepare attempt/version/digest/overwrite-check/evidence-kind/evidence | — | P prepare_draft(attempt_id, version, package_digest, evidence_kind, overwrite_check, evidence), A | — | K:258,362, M:492 | `P / A / P / A` |
| Verify supervised draft | P publish verify-draft attempt/version/digest/draft-id/draft-url?/readback-digest/evidence-kind | — | P verify_draft adds optional note, A | — | K:175–337,362, M:500 | `S / A / P / A` |
| Flag unknown draft | P publish unknown attempt/version/digest/evidence-kind/reason | — | P unknown_draft same data, A | — | K:175–337,362, M:510 | `P / A / P / A` |
| Reconcile supervised draft | P publish reconcile-draft attempt/evidence-kind/note/readback-evidence | — | P reconcile_draft same data, A | — | K:175–337,362, M:517 | `P / A / P / A` |
| Review supervised draft | — | — | P review_draft(attempt_id,event_id,choice,note?), O | P review controls | M:523, components/publishing.tsx:57–89 | `A / A / P / P` |
| List campaigns and view details/assets | — | — | P GET /api/campaigns, /{id}, /{id}/assets/{asset_id} | P Campaigns and render assets | H:248–250, pages/campaigns.tsx:56,90 | `A / A / P / P` |
| Import campaign tracker manifest | P campaign-track import [--upsert] manifest.json | — | — | — | K:431–444, pages/campaigns.tsx:66 | `P / A / A / A` |
| Preflight campaign tracker | P campaign-track preflight slug [--post slug] [--json] | — | — | — | K:426,764 | `P / A / A / A` |
| Mark channel posted | P campaign-track mark-posted campaign/post/channel/posted-url?/owner-steps? | — | P POST channel /mark-posted, path ids plus posted_url?/owner_steps?, O | S mark posted form sends URL only | K:386–424, H:573–595, pages/campaigns.tsx:30,168–169 | `P / A / P / S` |
| Reopen posted channel | — | — | P POST channel /reopen, ids, O | P Reopen | H:597, pages/campaigns.tsx:158–169 | `A / A / P / P` |
| Approve channel draft | — | — | P POST channel /approve, ids and draft_version?, O | P approve sends draft_version | H:616–650, pages/campaigns.tsx:343 | `A / A / P / P` |
| Hold or clear campaign hold | — | — | P POST channel /hold reason or /clear-hold, O | P reason presets and Clear hold | H:651–656, pages/campaigns.tsx:346–357 | `A / A / P / P` |
| Request campaign revision | — | — | P POST channel /request-revision note/chips, O | P note/chips form | H:657–660, pages/campaigns.tsx:359–379 | `A / A / P / P` |
| Plan and inspect file-based campaign | P campaign plan/status campaign.md | — | — | — | K:666–699 | `P / A / A / A` |
| Approve file-based campaign | P campaign approve campaign.md, interactive TTY and batch digest | — | — | — | K:673–695 | `P / A / A / A` |
| Execute or reconcile file-based campaign | P campaign run file [--use-credential-store --bluesky-credential/--github-credential]; reconcile file item --absent | — | — | — | K:585–651 | `P / A / A / A` |
| Check Bluesky health | P campaign check-bluesky-health [url], status text/exit | — | — | — | K:653–659 | `P / A / A / A` |
| Collect monitoring | P monitoring collect platform/track-path | — | — | — | K:446–503 | `P / A / A / A` |
| Read monitoring | — | — | P GET /api/monitoring/summary, owner/monitoring bearer | P Monitoring via owner unlock | src/monitoring/mod.rs:16–29, pages/monitoring.tsx:100 | `A / A / P / P` |
| List credentials | P credentials list, JSON with local KEK/store | — | P GET /api/credentials owner auth | P unlock and list | K:900–914, C:230,385, pages/credentials.tsx:261 | `P / A / P / P` |
| Create/import provider credentials | P credentials import-env from process config | — | S POST /api/credentials provider/kind/payload, owner auth | S form for supported providers and manual fields | K:900–911, C:389–396,438–455, pages/credentials.tsx:198–222 | `P / A / S / S` |
| Replace/revoke provider credential | — | — | P POST /{id}/rotate expected_version/payload and /revoke | P Rotate/Revoke | C:232–233,459–500, pages/credentials.tsx:171–186 | `A / A / P / P` |
| Verify provider credential | — | — | P POST /{id}/verify | — | C:234,503–520 | `A / A / P / P` |
| Read credential audit | — | — | P GET /audit with filter | P credential activity filtered by id | C:231,521, pages/credentials.tsx:119–130 | `A / A / P / S` |
| Rotate credential master key | P credentials rotate-kek, local keys, text | — | — | — | K:900–906 | `P / A / A / A` |
| Provision API bearer | P credentials issue-token --scope/--actor/--capabilities?, prints secret | — | — | — | K:881–898, src/credentials/auth.rs:95–120 | `P / A / A / A` |
| Import OAuth app configuration | P credentials import-linkedin-app/import-x-app [--file] or stdin | — | — | — | K:849–879 | `P / A / A / A` |
| Connect OAuth account | — | — | P LinkedIn/X start + callback, owner session and pending state | S Connect X only | C:238–241,887–1094, pages/credentials.tsx:224–245 | `A / A / P / S` |
| Import/capture browser session | P import-browser-session provider/account/file or stdin, system actor | — | S capture start/complete route lifecycle; callback/payload differ | — | K:814–847, C:235–237,1097–1201 | `P / A / S / A` |
| Prefill provider draft | P browser prefill provider/credential/post or inline or campaign; approval/scope flags | — | — | — | K:996–1212, docs/architecture.md:85–94 | `P / A / A / A` |
| Direct LinkedIn publishing | P publish linkedin credential/post/approval-hash?/api-version? | — | — | — | K:1213–1271 | `P / A / A / A` |
| Direct X publishing | P publish x credential/post or campaign selector, plus approval/reply flags | — | — | — | K:1329–1412 | `P / A / A / A` |
| Direct Bluesky publishing/reply | P publish bluesky campaign/post or parent/root identifiers and text, plus credential/approval flags | — | — | — | K:1413–1561 | `P / A / A / A` |

- **Registry/docs.** The business command enum and handler share core behavior. CLI flags are parsed separately, Axum routes and authorization are explicitly composed, and frontend forms and docs are authored separately. No four-surface generator or generated documentation pipeline identified. Examples at K:525–558, H:245–309, M:411–556, UI `store.tsx:17`, `docs/self-hosting.md:55–65`.
- **Identity, permission, errors, writes.** Business HTTP separates permission scope from actor attribution and has a distinct local-owner policy. Credential CRUD/verification derives actors from owner token/session and SQL audit persists events (`src/credentials/store.rs:208,538`; `migrations/sqlite/0002_credentials.sql`). CLI imports and KEK rotation use a fixed system actor. Token issuance accepts the future token subject as `--actor`, distinct from authenticating the caller. Campaign tracking persists status and timestamps (`src/campaigns_track/mod.rs:474–602`), and draft/publish events preserve domain evidence, while generic caller/interface-attributed business audit is not demonstrated by H:984–1017 or K:340–365. Browser prefill has dedicated start/outcome audit per `docs/architecture.md:85–94`. HTTP business errors are `{error: text}` with 400/404/409/422 etc. (H:51–93). Some are actionable, others e.g. “Invalid review details” give no remedy. Monitoring failures may be status-only (`src/monitoring/mod.rs:16–29`). CLI mixes JSON, human output and stderr/usage. UI can add its own corrective actions (campaign stale approval, reload) and narrows some inputs.
- **CI.** `.github/workflows/checks.yml:35,47–52,77–89` runs Rust tests, worked example and browser coverage. `tests/campaigns_track.rs:992–1034` checks CLI posted evidence and retry. Separate HTTP coverage is in that file around 30, 451 and 1139. No general same-contract four-surface test found. [Pinned CI](https://github.com/onsager-ai/kirzner/actions/runs/47342333486)
- **Runtime.** CLI help and the empty publication read ran on an install whose build identity was unverified. Earlier unauthenticated observations included successful loopback health, frontend, platform and publication reads, a credential refusal and a public HTTPS gateway error. CLI and HTTP publication reads exposed the distinct response keys described above. Server revision, browser interaction and authenticated effects remain unverified.

## Perrow

The pinned pilot shows static UI and in-memory state transitions. The inspected tree had no networked product service, CLI, MCP implementation or workflows. The anchor labels below refer to the static pilot and its plan at the restricted source pin.

| Capability | CLI | MCP | HTTP API | UI | Source | CLI / MCP / HTTP / UI |
| --- | --- | --- | --- | --- | --- | --- |
| View current stack and database state | — | — | — | D Displays dated sample state, and pause is disabled | Static pilot:70–89 | `A / A / A / D` |
| View hosting ROI and acknowledge decision | — | — | — | D Displays a linked Ostrom decision and alternatives. Acknowledgement updates the tab only. | Static pilot:92–113,282–285 | `A / A / A / D` |
| Connect sample accounts and choose target | — | — | — | D Preset example repository and selectable example destination | Static pilot:24–45,258–272 | `A / A / A / D` |
| Review/approve sample setup | — | — | — | D Reviews and approves sample choices in memory | Static pilot:46–65,274–280 | `A / A / A / D` |
| Prepare, approve or revert sample changes | — | — | — | D Previews and updates a sample property and revision | Static pilot:115–144,201–256,281–300 | `A / A / A / D` |
| Preview sample agent proposal | — | — | — | D Preset agent control and sample intent open a review preview | Static pilot:146–155,267–273 | `A / A / A / D` |

- The authored pilot plan and page have no generation registry. The agent choice is illustrative and establishes no identity. Disabled actions and messages explain demo state. Real permissions, service result envelopes and write audit are N/A for tab-local changes. CI listing for the source pin returned no runs.
- The plan describes future discovery, profile persistence, recovery and live approvals. The current pilot simulates setup and agent interactions. Ostrom retains the actual decision work. No installed Perrow CLI was located, and served artifact identity and browser execution remain unknown. Lane context mentions a hosted-option draft and a pending self-hosted preview, which provide planning evidence only. Restricted plan anchor:7–14,24–28.

## Tolmap · 5e8740412393c524db749f9a992654ef8adad1f7

Source shorthand. T = `src/main.rs`, Q = `src/query.rs`, X = `src/mcp.rs`, P = `src/service/personal_web.rs`; links and line refs below use the Tolmap pin. Shared CLI compact selectors are `--map/--repo/--commit/--snapshot --limit --format` as applicable (Q:18–56). MCP tools use same clap-derived names without `--`, launch-scoped data/cwd and JSON text outputs. HTTP refers to personal web, with paths abbreviated from `/api`. UI refers to personal React unless curated is specified.

| Capability | CLI | MCP | HTTP API | UI | Source | CLI / MCP / HTTP / UI |
|---|---|---|---|---|---| --- |
| List repos and freshness | P repos format JSON/text | P repos no args | P GET /maps; catalogue contract | P home Catalogue | T:65,786–804, X:18, P:105,222 | `P / P / P / P` |
| Inspect snapshot freshness | P status REPO or --repo and format | P status repo | P map /freshness, snapshot/repo and commit | P map freshness note | T:45–55,805–815, X:18, P:924–928, web/src/components/SnapshotFreshnessNote.tsx | `P / P / P / P` |
| Register and index | P add source, scan?, name?, source flags | — | P POST /personal/index provider_ids, async batch | P Add repository sheet | src/personal.rs:13–30, P:543–621, web/src/components/PersonalRepositorySheet.tsx | `P / A / P / P` |
| Scan directories for sources | S add --scan path combines discovery and add | — | P GET /personal/scan?path= | P folder scan and selection | src/personal.rs:13–21, P:348, docs/API.md:102 | `S / A / P / P` |
| Refresh repository | P refresh name or --repo, commit? and source flags | — | P POST /repositories/{id}/refresh queues committed HEAD | P Refresh | src/personal.rs:33–41, P:622–632, web/src/routes/RepositoryPage.tsx:83–132 | `P / A / P / P` |
| Remove repository | P rm name | — | P DELETE /repositories/{id} | P typed name confirmation | T:77, P:322, web/src/routes/RepositoryPage.tsx:127 | `P / A / P / P` |
| Repository snapshot history | — | — | P GET /repositories/{id}/history | P Snapshot history | P:265, web/src/routes/RepositoryPage.tsx:65–71,132 | `A / A / P / P` |
| Read exact or latest saved map | S compact queries consume selected map, no equivalent raw map read command | — | P GET /maps/snapshot/{id} or /maps/personal/{id}?commit= | P snapshot and map routes | docs/API.md:108–115, web/src/routes/MapView.tsx:75 | `S / A / P / P` |
| Read individual indexing job | — | — | P GET /jobs/{id} | P job and repository progress | P:633–655, web/src/routes/IndexJobView.tsx:651–660 | `A / A / P / P` |
| Read batch progress | — | — | P GET /personal/batches/{id} | P batch page | P:693, docs/API.md:104, web/src/routes/BatchProgressView.tsx | `A / A / P / P` |
| Cancel or retry indexing job | — | — | P POST /jobs/{id}/cancel or /retry | P job controls | P:656–692, web/src/routes/IndexJobView.tsx | `A / A / P / P` |
| District overview | P overview with shared query selectors | P overview same selectors, JSON only | S full map district data, no compact overview endpoint | S Layer overview, district selection, no compact query contract | Q:353, P:118, web/src/components/LayerOverview.tsx | `P / P / S / S` |
| Locate file or symbol | P where TARGET with shared query selectors | P where target | S district symbols via map detail, no equivalent search/filter response | S map SearchBox, file/symbol selection | Q:36–39,202, P:914, web/src/components/SearchBox.tsx | `P / P / S / S` |
| Direct import dependencies | P deps PATH --direction=in/out/both with query selectors | P deps path/direction | S map supplies raw edges, no direct deps endpoint | S selection uses map relationships, no same bounded query | Q:43–48,433, docs/QUERY.md:57–62, P:118 | `P / P / S / S` |
| Find import path | P route FROM TO with shared query selectors | P route from/to | — | — | Q:52–56,398, X:18–28 | `P / P / A / A` |
| Read retained source | — | — | P /maps/{owner}/{id}/source?commit=SHA&path= | P source reader | P:916–920, docs/API.md:111–115 | `A / A / P / P` |
| Map provenance and symbols | S compact query identity/coverage and where, no equivalent artifact response | S via compact queries | P /provenance and /symbols?district=N | P pins/district symbol data in map views | Q:77–84, P:914–915, web/src/routes/MapView.tsx:75 | `S / S / P / P` |
| Structural change comparison | P check checkout or repo plus base/head/base-map/target/source/threshold flags | S check forces report-only and removes thresholds | S GET /compare/{owner}/{id}?base=SHA&head=SHA plus thresholds/report_only; retained commits | S retained snapshot comparison panel | T:280–328, X:122–127,185–188, docs/API.md:118–127, web/src/comparison/ComparisonPanel.tsx | `P / S / S / S` |
| Structural debt report | P debt with kind/path/district/top/cycle-evidence/partition-from and selectors | P debt fixed JSON via CLI | S map /debt, no same filter flags | S debt findings/view using map data | T:337–371, X:18–28, P:922 | `P / P / S / S` |
| Compare debt and measure series | P debt diff before/after; debt series checkout/range/first-parent/format | S debt_series only, no diff | S /compare/{owner}/{id}/debt gives built-in debt lens comparison on commits | S comparison debt lens | T:27–42, X:25–32, docs/API.md:122 | `P / S / S / S` |
| List and resolve lens | S lens check accepts standalone lens and map selectors, no per-repo list | — | P map /lenses or /lenses/{name} | P lens overlay/view | T:438–449, P:923,929, docs/API.md:148–159 | `S / A / P / P` |
| Compare lenses | — | — | P /compare/{owner}/{id}/lenses with base/head/lens/other? | P comparison lens controls | docs/API.md:121, web/src/comparison/ComparisonPanel.tsx | `A / A / P / P` |
| Suggest starter lenses | P lens suggest map selectors and out? | — | — | — | T:452–473 | `P / A / A / A` |
| Validate/build organization map | P org check manifest; org build manifest/clones/maps/out | — | — | — | T:476–501, docs/API.md:115–116,146 | `P / A / A / A` |
| Build/export map and render offline | P build repo or graph, source/layout/output options | — | — | S resulting offline HTML is viewable, no file-based UI builder | T:93–193, viewer/template.html, README.md:90 | `P / A / A / S` |
| Inspect extraction/detection | P dump-graph/dump-blend/detect | — | — | — | T:202–251,265–279 | `P / A / A / A` |
| Compare pipeline outputs | P parity reference/candidate/idf options | — | — | — | T:252–264, .github/workflows/ci.yml:225–236 | `P / A / A / A` |
| Generate polyglot report | P polyglot-report repo and sources/out | — | — | — | T:387–411 | `P / A / A / A` |
| Publish and browse curated immutable map pages | S curator/offline workflows produce bundle, separate from personal indexing commands | — | — | P curated published site entry point, reads embedded data | T:194–201, docs/design/public-maps/curation.md:3,48, web/src/curated/main.tsx:25 | `S / A / A / P` |

- **Registry/docs.** MCP tool allowlist is manual (X:18–34), but nine tool input schemas come from clap (X:65–95,122–176) and execution reuses CLI parser and report dispatch (X:179–256, T:746–815). CLI uses subcommand/flags and exit codes, MCP uses tool JSON names and text content with `isError` (JSON report bytes are inside text, not MCP structuredContent). Shared main report dispatch is genuine narrow parity. HTTP routes and UI actions are separate. Generated result/data bindings checked in CI (workflow 205–214) do not generate the four interfaces or docs. `docs/QUERY.md:64–89` and `docs/API.md:98–146` are authored and expose deliberate differences.
- **Identity, permission, errors, writes.** CLI/MCP act in local process context. Repo/map/commit selectors are resource arguments, not authenticated caller identity. Provider credentials for GitHub are resolved by process Git/gh credential helpers and kept out of arguments/logs (`docs/QUERY.md:210–239`). Personal HTTP has a network/Host/JSON boundary but no authenticated per-caller identity (P:98–179,961–963); UI uses that same server. MCP exposes only queries, so MCP write-audit is N/A until writes exist. CLI/HTTP/UI indexing status and job attempt persistence give an operation record, with no per-interface caller attribution shown in P:377–714 or `src/personal.rs:497`. CLI usage and input errors are stderr plus exit codes, MCP maps same diagnostics to tool errors, HTTP emits machine code and human message (`src/service/error.rs:1–3,72–93`); UI exposes recovery for interrupted jobs and retryable history reads (`docs/API.md:131–139`, `web/src/routes/RepositoryPage.tsx:118–119`). Error contracts differ across interfaces.
- **CI.** `tests/mcp.rs:134–397,411–443` checks exact report bytes, schema/flags, invalid queries and advisory check against CLI. `.github/workflows/ci.yml:205–214` runs bindings check and cargo tests, and The pinned GitHub-hosted run passed Rust and personal-library/browser journey jobs. Pipeline metric parity in workflow 225–236 is a separate gate. Full interface parity CI is absent in inspected workflows. The web journey exercises the shared library; it does not make every operation common or assert matching all-interface contracts.
- **Runtime.** The installed CLI identified as 0.1.0, versus 0.2.0 in the audited source manifests. Its help rejected MCP, and its saved-map overview and missing-fixture read exercised only that older install. The existing personal HTTP listener was unreachable during the bounded check. The release comparison below identifies a separate published source lineage.
- **Excluded transport/ops plumbing.** CLI web and mcp launch their respective interfaces. `worker` is an internal JSON stdin/progress executable tied to indexing, hidden credentials bridge and sandbox/ETA utilities are internal, and health checks are operational. These are outside the capability denominator. CLI source analysis commands with direct user outputs remain in scope.

The ten rows with MCP presence map to nine tools because compact query results also contribute partial provenance and symbol coverage. Lane context describes curated maps as prelaunch. npm and GitHub release metadata both showed 0.2.3, so the 0.1.0 probe describes the inspected install. Runtime behavior of current distributions remains unverified.

## Ostrom · 93c2c6d0c1055d5248f2fa72fb670f5893d64c15

CLI lines refer to src/platform/cli.ts, HTTP lines to src/platform/api.ts, MCP lines to src/platform/status-mcp.ts, and Dashboard lines to src/platform/dashboard-v2.html unless otherwise marked. CLI flags and HTTP field names are shown where the boundary matters. M4 denotes the owner operation surface in src/platform/m4-control.ts and src/platform/m4-write-policy.ts.

| Capability | CLI | MCP | HTTP | UI | CLI / MCP / HTTP / UI |
|---|---|---|---|---| --- |
| Liveness | — | — | GET /v1/health (140) | — | `X / X / X / X` |
| Platform status | status (657) | status_summary, aggregate (16,127) | GET /v1/health/summary (317) | System, Home and Fleet summaries (3195,3503,6075,7395) | `P / P / P / P` |
| Dashboard snapshot | — | — | GET /v1/dashboard (282) | Home and Analytics (3195,4667) | `A / A / P / P` |
| Fleet host state | — | status_summary connected/total counts (status-mcp-sanitize.ts:99–100) | GET /v1/hosts (187) | host indicator (7669) | `A / S / P / S` |
| Waits | status projection (657) | status_summary openWaits count (status-mcp-sanitize.ts:96) | GET /v1/waits (188) | health/dashboard projection (3503) | `S / S / P / S` |
| Thread PRs | status projection (657) | — | GET /v1/prs (189) | Operations, Lanes (3505,5173) | `S / A / P / S` |
| GitHub PR checks | status projection (657) | — | GET /v1/github/prs (190) | ? dedicated projection | `S / A / P / U` |
| Merge synchronization | factory sync-merges, tracked-repos-file/days (821) | — | POST /v1/github/merged-prs, prs (191) | — | `P / A / P / A` |
| Owner-interaction summary | — | — | GET /v1/owner-interactions (195) | Factory projection (3993) | `A / A / P / S` |
| Owner-interaction rollup import | rollup interactions record, stdin JSON (829) | — | POST /v1/owner-interactions/rollups or /rollup (196) | — | `P / A / P / A` |
| Owner-interaction evidence collection | rollup interactions collect, host/T3 DB/pilot options (CLI help, 99) | — | — | — | `P / A / A / A` |
| Semon analytics snapshot | — | — | GET /v1/semon/analytics (199) | Analytics and Lanes (6145,6439) | `A / A / P / P` |
| Semon contract comparison | semon parity, kind/limit (819) | — | GET /v1/semon/parity, kind/limit (200) | — | `P / A / P / A` |
| Semon import | semon sync, base-url/token-file/endpoints/dry-run (1180–1220) | — | POST /v1/semon/sync (712) | — | `P / A / P / A` |
| Pilot attempts read | — | — | GET /v1/pilot-attempts (203) | Analytics Quality projection (4268) | `A / A / P / S` |
| Pilot attempts import | rollup pilot-attempts record, stdin JSON (832) | — | POST /v1/pilot-attempts (203) | — | `P / A / P / A` |
| Factory metrics | status via factory field (657) | — | GET /v1/factory and /v1/analytics/summary, range options (215) | Factory and Analytics (2466,4666) | `S / A / P / P` |
| Adoption summary | adoption summary (634) | status_summary includes aggregate counts (16) | GET /v1/adoption (236) | Adoption panel (6658) | `P / S / P / P` |
| Adoption detail | — | — | GET /v1/adoption/detail, kind/key (240) | Product detail (6683) | `A / A / P / P` |
| Adoption collection and ingest | adoption collect, config and source filters (1273) | — | POST /v1/adoption/snapshots and /published-posts (241,246), internal feed routes (62–63) | — | `P / A / S / A` |
| Spend read | spend summary, scope/scope-id/period/source (805); spend query-semon is local upstream query | status_summary includes availability (16) | GET /v1/spend/summary, includes rollupOnly (261) | Spend summary with rollupOnly=true (3710) | `P / S / P / S` |
| Spend rollup ingest | spend record-rollup, JSON (809) | — | POST /v1/spend/rollups (251) | — | `P / A / P / A` |
| Pricing pilot read | spend pricing-pilot (817) | — | GET /v1/spend/pricing-pilot (256) | ? dedicated projection | `P / A / P / U` |
| Pricing pilot ingest | spend record-pricing-pilot, stdin JSON (815) | — | POST /v1/spend/pricing-pilot (256) | — | `P / A / P / A` |
| Digest cost ingest | spend record-digest-cost, stdin JSON (811) | — | POST /v1/spend/digest-cost (260) | — | `P / A / P / A` |
| Owner digest | digest, window (659) | read_latest_digest, window, sanitized (20,131) | GET /v1/digest, window (331) | digest selector (2286) | `P / S / P / P` |
| Checkpoint list | checkpoint list, lane/kind/since/limit (701) | — | GET /v1/checkpoints, same filter concepts (340) | lane feed, fixed limit and local kind filter (6302,6490) | `P / A / P / S` |
| Checkpoint add | checkpoint add kind/summary/evidence/ref, context wrapper (484,508) | — | POST /v1/checkpoints/self, callerThread + content (336) | — | `P / A / P / A` |
| Announcement list | announcement list, unread/lane/include-expired/limit (705) | — | GET /v1/announcements, unread/includeExpired/callerThread/lane/limit (350) | feed, fixed limit=20 (6106) | `P / A / P / S` |
| Announcement create | announcement create, title/body/lanes/priority/evidence/expires-at (489) | — | POST /v1/announcements/self, callerThread + content (346) | — | `P / A / P / A` |
| Announcement acknowledgement | announcement read id (495,512) | — | POST /v1/announcements/:id/self-read, callerThread (356) | — | `P / A / P / A` |
| Decision list | decision list, status/authority/urgency/lane (710) | list_open_decisions, no arguments, pending subset (18,129) | GET /v1/decisions, filters (361) | Owner decision filters preset (1431–1432) | `P / S / P / S` |
| Decision read | decision show id (714) | — | GET /v1/decisions/:id (380) | selected from decision feed (1431,4949) | `P / A / P / P` |
| Decision creation | decision create, title/authority/category/urgency/recommendation and optional routing/evidence; remote self path (665,681,1238) | — | POST /v1/decisions or /decisions/self/create, requestedBy or callerThread (361,365) | — | `P / A / P / A` |
| Requester resolve or retract | decision resolve id, status/note (672,1247) | — | POST /v1/decisions/:id/self-resolve (369) | — | `P / A / P / A` |
| Legacy operator answer | decision answer id, status/by/answer/rationale (716) | — | POST /v1/decisions/:id/answer or /decide, decidedBy attestation (390) | — | `P / A / P / A` |
| Supersede decision | decision supersede id, by-decision/by/rationale (721) | — | POST /v1/decisions/:id/supersede, supersededById/actor/rationale (396) | — | `P / A / P / A` |
| Verify active decision or audit | decision verify ID or audit ID, optional action/precondition (725) | decision_verify requires audit_id only (19,27,120) | GET /v1/decisions/:id/verify or /v1/decisions/audit/:id (374,384) | — | `P / S / P / A` |
| Lane list | lane list (754) | list_lanes, includes current goals (17,128) | GET /v1/lanes (398) | Lanes (5091,5173) | `P / P / P / P` |
| Lane detail | lane show slug (756) | — | GET /v1/lanes/:slug or /detail (432) | Lane drill-in (5761,6485) | `P / A / P / P` |
| Lane create | lane create slug/name/priority/owner-agent (749) | — | POST /v1/lanes (398) | — | `P / A / P / A` |
| Lane update | lane update slug/name/status/owner-agent/priority (758) | — | PUT /v1/lanes/:slug (438) | — | `P / A / P / A` |
| Read goals | goal get [slug], aggregate or lane (763) | list_lanes includes current goals (17) | GET /v1/goals or /v1/lanes/:slug/goal (402,461) | Lanes and lane detail (5173,6485) | `P / S / P / P` |
| Set goal | goal set or goal-self set, slug, statement/metric/target/current/unit/week/plan/decision/source; explicit thread accepted by self form (780,786,426) | — | PUT lane goal or POST goal/self action=set and callerThread (439,471) | — | `P / A / P / A` |
| Complete goal | goal complete or goal-self complete, slug, week/current, thread on self form (782,788) | — | POST lane goal/complete or goal/self action=complete and callerThread (439,473) | — | `P / A / P / A` |
| Goal audit read | goal audit, lane (784) | — | GET /v1/goals/audit, lane (409), private (dashboard.ts:259) | — | `P / A / P / A` |
| Goal drift audit | goal audit-drift, dry-run/judge-config (1171) | — | POST /v1/goals/audit-drift, dryRun/judgeConfig (416) | — | `P / A / P / A` |
| Policy rules | policy list (835) | — | GET /v1/policy/rules (475) | — | `P / A / P / A` |
| Policy events | status alerts projection (657) | status_summary openPolicyAlerts count (status-mcp-sanitize.ts:97) | GET /v1/policy/events, query as object (476) | Quality projection (4268) | `S / S / P / S` |
| Reminders list | reminder list, source (840) | — | GET /v1/reminders, source (478) | Lanes (5091) | `P / A / P / P` |
| Reminder sync | reminder sync, stdin JSON (837) | — | POST /v1/reminders/sync (477) | — | `P / A / P / A` |
| Friction list | friction list, status/kind (847) | — | GET /v1/friction, status/kind (479) | open friction (3505) | `P / A / P / S` |
| Friction log | friction log, kind/summary/lane/rule/due-date/retro-date, internal add (842) | — | POST /v1/friction (481) | — | `P / A / P / A` |
| Friction update | friction update id, status/kind/due-date/retro-date/summary (849) | — | PATCH /v1/friction/:id (483) | — | `P / A / P / A` |
| Budget list | budget list (803) | — | GET /v1/budgets (487) | Factory budget rows via health (4698–4713) | `P / A / P / S` |
| Budget set | budget set, scope/scope-id/period/cap-usd/warn-pct/source/enabled (792) | — | PUT /v1/budgets (489) | — | `P / A / P / A` |
| Agents | status projection (657) | status_summary trackedAgents count (status-mcp-sanitize.ts:98) | GET /v1/agents (491) | Lane agent projections (5173) | `S / S / P / S` |
| Runs | status active/latest/stalled projection (657) | status_summary active/stalled counts (status-mcp-sanitize.ts:94–95) | GET /v1/runs (497) | System/Fleet projection (3503) | `S / S / P / S` |
| Semon run linkage | run link-semon id/session-uid (801) | — | PUT /v1/runs/:id/semon-session, sessionUid (492) | — | `P / A / P / A` |
| M4 orchestrator hosts | — | — | GET /v1/m4/hosts (167) | Fleet and Control (6076,6941) | `A / A / P / P` |
| M4 projects | — | — | GET /v1/m4/hosts/:id/projects (156) | Control host picker (6047,7007) | `A / A / P / P` |
| M4 models | — | — | GET /v1/m4/hosts/:id/models (156) | Control model picker (6047,7007) | `A / A / P / P` |
| M4 sessions | — | — | GET /v1/m4/hosts/:id/sessions (156) | orchestration catalog (6006) | `A / A / P / S` |
| M4 audit | — | — | GET /v1/m4/audit, limit/action/hostId (175) | Control audit (7272) | `A / A / P / P` |
| M4 settings read | — | — | GET /v1/m4/settings (158) | Settings (6716,7175) | `A / A / P / P` |
| M4 connector pairings list | — | — | GET /v1/m4/connector-pairings (159) | Settings (6715,7133) | `A / A / P / P` |
| M4 confirmation issue | — | — | POST /v1/m4/confirmations, action/target, 120 s (M4:25,192) | Owner decision and Control confirmation (4891,6757) | `A / A / P / S` |
| M4 owner decision resolve | — | — | POST /v1/m4/decisions/:id/resolve, action/confirmation/clientRequestId + answer data (M4:24) | Approve/Reject/Defer, gated by deployment (4826,4906,4949) | `A / A / P / P` |
| M4 owner decision retract | — | — | POST /v1/m4/decisions/:id/retract (M4:24) | ? direct button evidence | `A / A / P / U` |
| M4 session start | — | — | POST /v1/m4/sessions/start, host/project/model/prompt (M4:20) | Start thread (6889) | `A / A / P / P` |
| M4 session send | — | — | POST /v1/m4/sessions/send, host/session/message/mode (M4:20) | Send message (6862) | `A / A / P / P` |
| M4 session interrupt | — | — | POST /v1/m4/sessions/interrupt, host/session (M4:20) | Control action (6873) | `A / A / P / P` |
| M4 session stop | — | — | POST /v1/m4/sessions/stop, host/session (M4:20) | Control action (6873) | `A / A / P / P` |
| M4 session lifecycle | — | — | POST /v1/m4/sessions/lifecycle, settle/unsettle/archive/unarchive (M4:20,34) | Control action (6873) | `A / A / P / P` |
| M4 host pairing start | — | — | POST /v1/m4/hosts/pair/start (M4:27) | Start pairing (7080) | `A / A / P / P` |
| M4 host pairing complete | — | — | POST /v1/m4/hosts/:id/pair/complete (M4:21) | Complete pairing (7196,7202) | `A / A / P / P` |
| M4 full access change | — | — | POST /v1/m4/hosts/:id/full-access (M4:21) | enable/revoke (7259) | `A / A / P / P` |
| M4 host unlink | — | — | POST /v1/m4/hosts/:id/unlink (M4:21) | Unlink host (7261) | `A / A / P / P` |
| M4 credential TTL update | — | — | POST /v1/m4/settings, credentialTtlDays (M4:30,306) | Save expiry cap (7175) | `A / A / P / P` |
| M4 connector pairing approval | — | — | POST /v1/m4/connector-pairings/approve, userCode (M4:31,320) | Settings (7133) | `A / A / P / P` |
| M4 connector pairing denial | — | — | POST /v1/m4/connector-pairings/deny, userCode (M4:32,311) | Settings (7133) | `A / A / P / P` |
| Connector local setup/status | connect, operator tooling (CLI help) | — | ? connector operator protocol mapping | — | `P / A / U / A` |
| Decision delivery OAuth setup/revocation | decision outbox-auth / outbox-revoke, URL/token path options (CLI help) | — | — | — | `P / A / A / A` |
| Telegram owner trial and delivery status | telegram, operator tooling (CLI help) | — | private delivery-status route, dashboard.ts:259 | — | `P / A / S / A` |
| Service startup/Status approval | daemon serve/dashboard/status-mcp/status-mcp-approve (CLI help) | — | — | — | `P / A / A / A` |

### Ostrom contract evidence

- The socket is mode 0600 (api.ts:778), and direct CLI mode dispatches against SQLite (cli.ts:1266). Public dashboard access applies token or Cloudflare identity as configured and does not proxy arbitrary writes (dashboard.ts:158–268). MCP is scoped OAuth status:read (status-mcp-oauth.ts:8,215–224), with no product write tools (status-mcp.ts:15–31). Its discovery and JSON-RPC are distinct from the socket HTTP API.
- Status, decision list, lane list, digest, and decision audit verification overlap directly. MCP applies a fixed pending-decision scope and sanitizes outputs. CLI formats JSON by opt-in and may return digest Markdown or an error reason with nonzero status. MCP encodes success JSON in text content and errors as JSON-RPC or isError text (status-mcp.ts:84–138). CLI errors are a single error string, optionally JSON (cli.ts:1288–1296). Socket JSON errors include optional machine code (api.ts:539–565,755–763). The dashboard has session, M4 and generic error handling (dashboard-v2.html:1633–1694). Input correction exists for selected bad values. Generic “Platform status unavailable.” and 500 are examples with no actionable recovery.
- M4 write identity is derived from verified owner credentials (m4-write-policy.ts:93–126), with subject binding for owner decisions, trusted dashboard origin, and actor/target-bound confirmation (api.ts:141–154, m4-control.ts:53–65,192–235). Intent, denial, failure and success/receipt evidence are present on M4 state-changing paths (m4-control.ts:296–329,358–410,554–557; store.ts:1309,1417,1722–1765). Confirmation issuance is ephemeral and shouldn't be counted as proof of an audited platform mutation. The UI invokes the same HTTP control path, so its audit evidence is inherited from that path.
- Private legacy answer deliberately accepts decidedBy as an attestation (api.ts:390–394); supersede CLI explicitly accepts --by (cli.ts:721–724). Self operations commonly derive a thread in the standard wrapper, but the server consumes callerThread in arguments on a private OS-account-authenticated socket (api.ts:336,347,358,366,371,439–445; cli.ts:430–454,1247–1260). Goal self set/complete returns the goal and a goal audit (store.ts:2701–2719). Checkpoint/announcement rows carry author thread or receipt as business state (store.ts:2543,2589,2651). No universal per-interface audit is evidenced for lane, budget, friction, rollup and similar mutations. Unreviewed actor and per-write logging details remain unknown rather than inferred from these examples.
- Separate CLI usage/dispatch, MCP array, HTTP dispatch, dashboard routes, and authored docs (cli.ts:43–132,634–854; status-mcp.ts:15–31; api.ts:119; dashboard-v2.html:1427,6757; docs/platform.md:33–64,156–161). M4 policy and shared store are real reuse. Neither generates all four interfaces and docs. CI runs API/CLI/MCP/dashboard tests and browser gate (ci.yml:55–82,96–127), but no single four-interface parity assertion was established from those entry points. Pinned CI success [47522258199](https://github.com/onsager-ai/ostrom/actions/runs/47522258199).
- The installed Ostrom CLI and daemon identified the same build, `2ec299704b54447342bed7cd47d9bae02b754c53`, which differs from the independently audited source. A CLI status read succeeded. Exact pinned runtime, scoped MCP discovery and owner dashboard behavior remain open on this parity evidence.

## Semon · ad1b47f6dc1bfc5182314c4b011ee99d4943bdbb

CLI spans refer to crates/semon-cli/src/main.rs (“main”). MCP core is crates/semon-sessions/src/mcp.rs and native definitions are crates/semon-sessions/src/query.rs; ASI is the Analytics Schema Interface. HTTP source shorthands “Viewer”, “Catalog” and “Push” refer to crates/semon-sessions/src/viewer.rs, crates/semon-sessions/src/catalog_warehouse/http.rs, and crates/semon-push/src/serve.rs. UI endpoint calls are in crates/semon-sessions/src/viewer.generated.js and the source under ui/src. A Viewer projection can have different defaults, filters, pagination and selection semantics.

| Capability | CLI | MCP | HTTP | UI | CLI / MCP / HTTP / UI |
|---|---|---|---|---| --- |
| List sessions | query list_sessions, state/repo/newer-than/parent/harness/limit | list_sessions, state/repo/since/parent/harness/limit (query.rs:290) | GET /api/sessions, scope/limit/harness/repo/no_repo/model/q/sid/machine/cursor (Catalog:75–137) | Session catalog | `P / P / P / P` |
| Read session | query get_session ID | get_session id (query.rs:310) | GET /api/sessions with sid and identity helpers (Catalog:104,453) | Session page | `P / P / P / P` |
| Activity page | query get_session_activity ID, generation/kind/cursor/limit | get_session_activity same logical fields (query.rs:322) | session anchor, trace and observation projections (Catalog:472,929,977,1021) | Session trace/activity projection | `P / P / S / S` |
| Transcript page | query read_transcript ID, before/after/turn/step/limit | read_transcript translates same native args (query.rs:339) | GET /api/session-transcript, machine/sid and Viewer pagination (Catalog:1126) | Session transcript | `P / P / P / P` |
| Stall detection | query stalls, idle-minutes/newer-than | stalls, idle_minutes/since (query.rs:359) | ? dedicated route | ? dedicated view | `P / P / U / U` |
| SQL query | query sql QUERY params/limit/timeout-ms (main:1283) | sql query/params/limit/timeout_ms (main:1284–1296) | POST /api/asi/sql, admitted JSON body (Viewer:914,994,1242) | — | `P / P / P / A` |
| ASI schema | query schema, table (main:1354) | schema table and schema resource (main:1354,3148–3152) | GET /api/asi/schema (Viewer:914,1242) | — | `P / P / P / A` |
| Body search | query search QUERY repo/harness/part/since/until/limit (main:1331) | search same logical fields (main:1331–1342) | POST /api/asi/search (Viewer:1242) | ? Viewer catalog q is separate; ASI-specific UI unverified | `P / P / P / U` |
| Body view | query view UID, part (main:1345) | view uid/part (main:1345–1351) | POST /api/asi/view (Viewer:1242) | ? transcript access is separate; ASI-specific UI unverified | `P / P / P / U` |
| Context growth | query context_growth SESSION_UID since/until/limit (main:1300) | context_growth session_uid/since/until/limit (main:1300–1311) | — | ? presentation of equivalent ASI series | `P / P / A / U` |
| Lane lineage and health | query lane_health ROOT_SESSION_UID (main:1315) | lane_health root_session_uid (main:1315–1321) | — | ? exact equivalent | `P / P / A / U` |
| Stream cards | query stream_cards, startup received-cards scope (main:1325,3401) | stream_cards {}, startup received-cards (main:1325,3350) | — | ? exact equivalent | `P / P / A / U` |
| Durable row insertion | asi add TABLE --id ID --values FILE or stdin (main:415,471) | asi_add table/id/values object, local author required (main:3164–3198) | — | — | `P / P / A / A` |
| Durable state backup | asi backup PATH, cache (main:415,1905–1910) | — | — | — | `P / A / A / A` |
| Machine/session tree | sessions default, JSON, machine, home and window options (main:1080,2710–2744) | — | GET /api/tree (Viewer:2058) | Machine/session tree | `P / A / P / P` |
| Session source discovery | — | — | GET /api/session-sources and /api/session-capabilities (Viewer:3272,4873) | Source and readiness controls | `A / A / P / P` |
| Session identity/location | — | — | GET /api/session-identity and source candidate routes (Catalog:420–468) | Session link resolution | `A / A / P / S` |
| Resolve native session | — | — | GET /session/by-native/… (Viewer:1066, Catalog:490) | Incoming native links | `A / A / P / S` |
| Focused transcript entry | read_transcript step/turn projection (query.rs:339) | read_transcript step/turn projection (query.rs:339) | GET /api/session-entry (Catalog:1144) | Entry detail | `S / S / P / P` |
| Session annotations | — | — | GET /api/session-annotations (Catalog:525) | annotations view | `A / A / P / P` |
| Session Home feed | — | — | GET /api/session-home (Catalog:661) | Viewer Home feed | `A / A / P / P` |
| Viewer Home read with seen-list | — | — | POST /api/viewer/home, JSON seen array (Viewer:1306–1335) | Viewer Home client (viewer.generated.js:53) | `A / A / P / P` |
| Viewer chrome metadata | — | — | /api/viewer/chrome (generated Viewer client) | Shell/account chrome | `X / X / X / X` |
| Viewer analytics page data | — | — | /api/viewer/analytics (generated Viewer client) | Viewer Analytics | `A / A / P / P` |
| Spend analytics | analytics spend with reporting options (main:540,820–924) | — | GET /api/analytics/spend (Viewer:1057,1128) | ? equivalent spend dataset | `P / A / P / U` |
| Completeness analytics | analytics completeness (main:541–542,820–924) | — | GET /api/analytics/completeness (Viewer:1059,1129) | ? exact report | `P / A / P / U` |
| Task analytics | analytics tasks (main:544) | — | GET /api/analytics/tasks (Viewer:863,1133) | ? exact report | `P / A / P / U` |
| Communication analytics | analytics communication (main:545) | — | GET /api/analytics/communication (Viewer:864,1134) | ? exact report | `P / A / P / U` |
| Owner interaction analytics | — | — | GET /api/analytics/owner-interactions, days/time zone options (Viewer:861,866,1131) | ? exact report | `A / A / P / U` |
| Checkpoint analytics | — | — | GET /api/analytics/checkpoints (Viewer:862,1058,1132) | ? exact report | `A / A / P / U` |
| Pilot attempt analytics | — | — | GET /api/analytics/pilot-attempts (Viewer:1038,1130) | ? exact report | `A / A / P / U` |
| Materialize analytics | analytics materialize, watch/batch/deadline/lock/source options (main:521,592,2297) | — | — | — | `P / A / A / A` |
| Publish prices | analytics publish-prices (main:522,947) | — | — | — | `P / A / A / A` |
| Refresh rollups | analytics refresh-rollups, cache (main:523) | — | — | — | `P / A / A / A` |
| Analytics coverage | analytics coverage, cache/codex-home/json (main:538,925) | — | — | — | `P / A / A / A` |
| Extractor evaluation | analytics eval-extractor, extractor/t3-db/ids/json (main:539,555,1803) | — | — | — | `P / A / A / A` |
| Analytics export | analytics export DESTINATION, cache (main:548,1019,1984) | — | — | — | `P / A / A / A` |
| Analytics migration | analytics migrate-v9-to-v10, from/to/custody/namespace (main:549,985,1817) | — | — | — | `P / A / A / A` |
| Analytics reset | analytics reset confirm/export choice (main:550,1035,2010) | — | — | — | `P / A / A / A` |
| Backfill pricing | pricing backfill-history, input/dry-run (main:351) | — | — | — | `P / A / A / A` |
| Archive prune | archive prune, retention/cache (main:381) | — | — | — | `P / A / A / A` |
| Receiver and local Viewer startup | receive --dir/listen/public-url etc., sessions --serve (main:1593,1705,2666) | — | — | — | `P / A / A / A` |
| Machine pairing | pair URL CODE or pair --dir DIR (main:2443) | — | /v1/pair, Viewer /api/viewer/pair and pairing state endpoint (Push:810,851; Viewer:1211,1229) | Receiver pair controls | `P / A / P / P` |
| Machine unpair | unpair [MACHINE_ID --dir DIR] (main:2465) | — | /v1/unpair (Push:811,975) | ? exact management control | `P / A / P / U` |
| Receiver machine list | receive machines --dir (main:1593) | — | /api/viewer/manage projection (Viewer:1165) | Manage machine list | `P / A / S / P` |
| Receiver machine rename/clear | receive name ID NAME or --clear (main:1593) | — | ? Viewer management equivalent | ? exact management control | `P / A / U / U` |
| Receiver storage refusal | — | — | GET /api/viewer/receiver-storage (Viewer:1202) | Receiver storage notice | `A / A / P / S` |
| Push native data and facts | push, receiver/window/rate/stream-card/T3 options (main:1529,2485) | — | /v1/push/append, /facts and T3 telemetry dispatch (Push:812–813,1021–1026) | — | `P / A / P / A` |
| Push status | ? operational CLI display | — | /v1/push/status (Push:814) | ? exact status | `U / A / P / U` |
| Manage snapshot | ? sender command exposure | — | /v1/manage/snapshot (crates/semon-push/src/manage.rs:14,506) | ? exact projection | `U / A / P / U` |
| Receiver token inspection | token --dir DIR [--snapshot or --list] (main:2393) | — | — | — | `P / A / A / A` |
| Receiver token revoke | token --dir DIR --revoke ID (main:2393) | — | ? management endpoint equivalence | ? management action | `P / A / U / U` |

### Semon contract evidence

- Native query definitions in query.rs:270–369 generate CLI help (main:3365–3410) and MCP tool descriptors (mcp.rs:193–205). ASI CLI help and MCP display share main:1279–1365 except asi_add is appended in the MCP extension and parsed separately on CLI (main:415,3161–3173). Native CLI maps --newer-than to since and converts underscore flags to hyphens. The Viewer catalog parses another schema (Catalog:75–137). Native read CLI/MCP uses shared query dispatch (main:2779; mcp.rs:220–225). HTTP ASI uses a separate admission and dispatch (Viewer:890–1004,1240–1245). ASI schema resource is generated, while README, docs/cli-compatibility.md and docs/push-protocol.md remain authored files. A single registry generating CLI/MCP/HTTP/UI and docs is absent in the inspected paths.
- CLI and MCP trust the invoking OS process and its configured local files; no caller field appears in the listed query schemas. Target IDs and SQL arguments are resource selectors. ASI origin-local reads refuse remote configuration. The local Viewer uses token/cookie/Host/Origin rules; receiver access and analytics-specific rules vary (Viewer:734–832,1067–1160). Write identity for ASI is the local author/store context, and asi_add caller input is a table, author-assigned row identifier and values, not an actor (main:3164–3189). Viewer ASI does not expose durable add (Viewer:1240). Machine push uses authenticated token binding where a machine is enrolled, with separate enrollment and owner management paths (Push:810–975).
- Native query success can be JSON on CLI, while MCP puts serialized JSON in a text content block with isError (mcp.rs:220–236). Typed ASI errors carry code/message/detail (main:3143; Viewer:837–859). Local Viewer native failures include plain 400/404/405/500 messages (Viewer:2034–2055). Validation can name a corrective field. Runtime “Forbidden” alone did not suggest a credential or permitted action. ASI insertion returns id/revision, with duplicate/validation handling exercised in crates/semon-cli/tests/asi_surface.rs:189–259. That is a business receipt. Separate per-interface ASI audit was not established. Receiver HTTP manage-snapshot writes log credential ID and outcome on success and refusal (Push:883–889,952,969). Ordinary append/facts/T3 push paths log selected refusals and errors but do not show a per-success audit in that handler (Push:1021–1052). Audit retention and coverage for enrollment, token management, materialization, reset, migration, pricing, and local administration are open.
- Targeted cross-interface CI code exists. Native CLI/MCP contract suite uses fixture anchors (crates/semon-cli/tests/agent_surface.rs:334,478,738,1085). ASI tests cover CLI/MCP, HTTP ASI admission, search/view wire routes and typed errors (crates/semon-cli/tests/asi_surface.rs:472,595,721,940,1003,1055). CLI has pricing parity artifacts (crates/semon-cli/tests/pricing_parity.rs). GitHub Rust workflow includes workspace cargo test and ASI features (rust.yml:196,259–269), and UI workflow uses browser/served contract suites (ui.yml:240,288–317). These tests establish selected pairs and surface contracts. No all-four-per-capability parity gate was located. See the CI results above for exact-head execution.
- The installed Semon CLI reported 0.1.0 and advertised 12 query operations. MCP discovery reported the same 12 query operations and one ASI write tool. Discovery establishes the installed advertisement. Version and executable identity do not pin the source commit, and there were no tool calls.
- Existing loopback receiver requests returned HTTP 403 JSON, which confirms a responding access boundary. Authenticated route behavior, UI execution, exact receiver build and cross-interface result/error comparison remain open.

## Lane comparisons

### Agent Workbench

AWB’s final self-audit reports **CLI 24/24, MCP 0/24, HTTP API 0/24 and UI 0/0**. Duhem reconstructs the same 24 CLI actions and the same zero first-party counterparts. Duhem keeps 24 applicable UI cells under its union-of-outcomes rule, whereas the lane uses an empty UI denominator. Neither credits native harness, starter or provider screens as first-party AWB UI. The comparator's 24 comes from 18 help names minus help and version, then +5 for the separate ops leaves, +1 each for pilot, share and prune. Duhem preserved its 25th inventory row, `awb version`, as X in all four columns. The npm help dispatcher, installed help and authored reference establish the denominator. [npm dispatcher](https://github.com/onsager-ai/agent-workbench/blob/a7d4e22f94f2dfc3589fc6198ac1bcf3d86591dd/bin/awb.mjs#L15-L176) · [Installed dispatcher](https://github.com/onsager-ai/agent-workbench/blob/a7d4e22f94f2dfc3589fc6198ac1bcf3d86591dd/skills/workbench-setup/scripts/workbench.mjs#L2863-L3036) · [Documented command list](https://github.com/onsager-ai/agent-workbench/blob/a7d4e22f94f2dfc3589fc6198ac1bcf3d86591dd/docs/reference.md#L522-L552)

The row alignment follows independent table order through Report triage. AWB numbers the same rows 1–24, with rows 12 and 13 switched because AWB puts thermal gate before thermal status. For Inspect lanes, AWB explicitly records both external GitHub data and native UI counterparts. AWB also marks native Codex hooks for Trust, T3 delivery for Format escalation, R2 for Upload/Download share and the configured inference provider for Evaluate advisory choice. Those cells have zero first-party numerator credit in both audits. The hooks and starter templates have their own responsibilities and no new product rows. The lane’s UI boundary is a declared scope decision. The pinned source shows no registry-backed UI exception.

The shared source pin is `a7d4e22f94f2dfc3589fc6198ac1bcf3d86591dd`. Shipped tag v0.2.69 resolves to `48fbf02bec72989f93923433fbf2833f31c57951`. The lane comparison records only Worker-guidance changes between those pins. npm version metadata and installed version agree on 0.2.69. The installed bootstrap's bytes and product effects were not established by the comparator. [Pinned release](https://github.com/onsager-ai/agent-workbench/releases/tag/v0.2.69) · [Commit comparison](https://github.com/onsager-ai/agent-workbench/compare/48fbf02bec72989f93923433fbf2833f31c57951...a7d4e22f94f2dfc3589fc6198ac1bcf3d86591dd)

### Perrow

The lane finds eight reachable browser demo actions. On its demo basis **CLI 0/8, MCP 0/8, HTTP API 0/8 and UI 8/8**. For real infrastructure effects all four are **0/0**.

The restricted self-audit at `c8c730a56d48510cf4018427684d2eac4bd0e059` and Duhem inspect the same restricted product pin `cbbcb20c005aa69d7be150c9c213d4e6925f1bd7`. Both find zero live product operations and no CLI, MCP or application HTTP. Duhem retains its six grouped demo rows, with UI **6/6** and each machine interface **0/6** on that grouping.

| Duhem row | Lane mapping and reason |
| --- | --- |
| View current stack and database state | Lane excludes dated sample state and disabled pause as read-only display. `bridge.html:67–89`. |
| View hosting ROI and acknowledge decision | Lane counts acknowledgement only. The tab-local indicator is the effect. Quoted alternatives and linked decision remain presentation. `bridge.html:92–113,281–285`. |
| Connect sample accounts and choose target | The target selection contributes to prepare sample deploy proposal. The sample account button advances to fixed data and adds no account operation. `bridge.html:24–45,257–273`. |
| Review/approve sample setup | Review binding is shared by proposal, with approval a separate change of sample state. `bridge.html:183–197,274–280`. |
| Prepare, approve or revert sample changes | Lane splits app revision, hostname, database reference, secret reference and revert. The Cost label switch does not add a capability in either rubric score. `bridge.html:162–182,201–222,247–256,281–300`. |
| Preview sample agent proposal | Lane groups with prepare sample deploy proposal. Agent preview fixes the hostname and the persona buttons alter the displayed name. `bridge.html:146–156,257–273`. |

The single in-memory rollback slot is replaced on each approval. Restore can fall back to the current selection when the saved active profile is absent. Changing the active hostname leaves the selection used for the next proposal stale. This is a prototype contract discrepancy even though live applicability is zero. Proposed demo fix, if still in scope, is to keep the selected domain and all fields of the prior profile in the same capture and use one proposal binding. Planned scope in the pinned pilot proposes the Ostrom preset, Decision Inbox approval and audit reuse. The comparator’s single typed proposal/deploy/revert execution path and CI cases are proposals conditioned on that scope proceeding. The plan is not evidence of a committed parity delivery or a provider write.

| Capability | UI source and effect | CLI | MCP | HTTP API |
| --- | --- | --- | --- | --- |
| Prepare a sample deploy proposal | Setup offers two hard-coded hostnames for one sample repository. The selected hostname fills the review and the plan and checks are fixed copy. Agent preview resets to the first hostname and opens the same review. `bridge.html:24–65` `bridge.html:183–197` `bridge.html:257–273` | — | — | — |
| Approve sample deploy | Saves the previous profile and active object in memory, populates the demo stack and shows the selected sample hostname. Both proposal paths arrive at this same button. The effect is entirely in memory. `bridge.html:274–280` `bridge.html:162–182` | — | — | — |
| Change app revision | Review and approve a replacement of the sample app label with a fixed prior checked revision. The displayed CI check is text. `bridge.html:162–182` `bridge.html:247–256` `bridge.html:286–300` | — | — | — |
| Change public hostname | Review and approve a toggle between the two sample hostnames in the in-memory demo stack. DNS and HTTPS appear as review copy. `bridge.html:162–182` `bridge.html:247–256` `bridge.html:286–300` | — | — | — |
| Change database reference | Review and approve a replacement of the in-memory database label with a preset preview database. No provider connection or data effect. `bridge.html:162–182` `bridge.html:247–256` `bridge.html:286–300` | — | — | — |
| Change secret reference | Review and approve a replacement of the in-memory production key label with the preset preview key label. No secret is read, changed or rotated. `bridge.html:162–182` `bridge.html:247–256` `bridge.html:286–300` | — | — | — |
| Revert demo profile | Reviews and restores the last saved profile and active object, then clears the saved slot. Revert is available only when a saved slot exists. No provider state is restored. `bridge.html:201–222` `bridge.html:247–256` `bridge.html:286–300` | — | — | — |
| Acknowledge hosting decision | Writes a status message and disables the button for the current page instance. Reload starts fresh. The recorded owner decision and its implementation are outside this handler. `bridge.html:107–112` `bridge.html:281–285` | — | — | — |

### Hayek

Hayek’s final lane checkpoint gives **CLI 0/0, MCP 0/0, HTTP API 0/0 and UI 0/0**. The lane excludes maintenance, browser share and delegated decision code, and edge infrastructure. No scoped registry exception was supplied. Duhem agrees that the product offers no first-party CLI, MCP or application HTTP operations. Duhem includes first-party browser behavior in the source denominator. The visibility filter changes which loaded reports appear. Share opens a native share sheet and its copy fallback writes the URL to the clipboard or offers manual selection. The follow-up composer accepts and validates a note and submits a distinct delegated effect through Ostrom. Four document navigation/read outcomes and PWA installation also count in the Duhem browser census. B:561–692,704–732,738–817,1119–1173,1226–1249. Share client:49–96. D:66–92,132–165,221–229.

The **14** source outcomes include five decision outcomes with distinct effects: status read/refresh, adopt, defer, reject and ask follow-up. Ostrom executes the read and mutations. The portal supplies the target, action and applicable note while the access gateway supplies owner identity. The remaining nine outcomes are four document reads/navigation actions, filter, share, copy, install and sign-in. The four maintenance rows are outside the end-user census. `scripts/build_portal.py:704–732,738–817,1119–1173,1307–1463`, `scripts/portal_decisions.js:28–59,66–92,132–165,212–229`. [Ostrom authorization and origin checks](https://github.com/onsager-ai/ostrom/blob/93c2c6d0c1055d5248f2fa72fb670f5893d64c15/src/platform/dashboard.ts#L179-L234)

The exact published owner bundle from product source `37af31d725ce86faa18f7b5aac94dd583c4b9687` and owner publication `5de792d38b6471d1a123fc7bf1b6860d34a4cee5` contained **zero decision panels, decision IDs or loaded decision clients across 101 HTML files**. The owner archive matched the publication record (SHA-256 `d49e69ae66c86cf7d9c04b382efc0eeedebbdfccb0159194f45071b6d6595ec3`). The bundle provides no execution evidence for those five outcomes. The exact-bundle replay used the published files locally and the independent live request stopped at the access boundary. Authenticated live HTML, decision calls and edge revision remain unverified. Evidence reference: restricted Hayek lane final checkpoint and Duhem owner audit, “Release and capture”. See also restricted builder `scripts/build_portal.py:704–732,1147–1149` and audience tests `tests/test_dual_build.py:412–457`.

### Kirzner

The crosswalk covers **88/88 lane rows and 65/65 Duhem rows** at the same audited product SHA, `a6fb14e43f1c52cac1c0c888a596a618c9b82621`. The independent groups expand to 83 lane outcomes. The remaining five lane rows are serve workspace/frontend, application health, transfer a campaign handoff pack to an external editor, copy a stored V2EX package to an external editor, and browser owner lock/unlock. The first comparison used lane revision `7a5fb36302d82bb9e9508b301fd804598d2f28be` and its **126/325** denominator. Revision `82dc1f693fdd043ac54d7b95cfd3bd9a524adf46` applied the merged rubric and retained three N/A cells for the browser-local owner lock/unlock operation, yielding **126/349** and UI **33/88**. Duhem records those as lane scope judgments. The independent 65-row census continues to use its own grouping and neither census finds MCP implementation. [Earlier lane comparison](https://github.com/onsager-ai/kirzner/blob/7a5fb36302d82bb9e9508b301fd804598d2f28be/docs/audits/interface-parity-a6fb14e4.md) · [Merged-rubric revision](https://github.com/onsager-ai/kirzner/blob/82dc1f693fdd043ac54d7b95cfd3bd9a524adf46/docs/audits/interface-parity-a6fb14e4.md)

Kirzner accepted Duhem’s Hold correction. The UI’s four reason choices match every reason the server accepts. The amended audit `d82eafe8c7ed492028701036233ad0de08cd099c` reports **CLI 33/87, MCP 0/87, HTTP API 60/87, UI 34/88 and overall 127/349**, with 24 partial, 198 absent and 3 N/A. Only that UI cell changed from the merged-rubric revision. `src/campaigns_track/mod.rs:663–721`, `src/campaigns_track/review_tests.rs:177–180`, `frontend/src/pages/campaigns.tsx:22,341–375`. [Amended audit](https://github.com/onsager-ai/kirzner/blob/d82eafe8c7ed492028701036233ad0de08cd099c/docs/audits/interface-parity-a6fb14e4.md)

Publication status uses the same item schema and implementation for CLI and HTTP, but HTTP adds a platform filter and returns items and a workspace revision. CLI has optional JSON, a separate attempts envelope and human output. The UI projects a selected view from multiple reads. Retained CI compares selected item arrays after extracting them from the different envelopes. The lane reports that frozen deploy provenance matches the product pin. Duhem’s observed loopback response and HTTPS gateway error do not establish served build identity. `src/main.rs:704–723,1571–1597`, `src/http.rs:928–933,962–979`, `src/publish/mod.rs:405–453`, `tests/publish_handoff.rs:533–601`. [Pinned Kirzner checks](https://github.com/onsager-ai/kirzner/actions/runs/47342333486)

- **Kirzner cell corrections on the independent basis.** HTTP settings read is P because the complete settings object is inline. Aggregate workspace UI, suggested-brief save, review-return and decide-next-action UI are S because they narrow the outcome or valid inputs. The File upload and retrieval UI is S because it can download/preview but offers no upload. Upload uses an owner-authorized raw byte body, name query, optional Content-Type and 5 MiB route limit. Publication-status CLI and UI are S relative to HTTP filter coverage. Verify-supervised-draft CLI is S because it omits the note. Credential Test is a direct UI implementation, so it is P. Credential audit UI is S because the control requests recent events for the selected credential. The disabled generic capture scaffold retains its original S code-level annotation without implemented credit. Anchors at the product pin: `src/http.rs:277,291,308,962–983,1069–1117`, `src/main.rs:273–298,518–558,704–723`, `src/model.rs:500–509`, `src/marketing.rs:801–824,1288–1310`, `frontend/src/store.tsx:4–13`, `frontend/src/pages/handoffs.tsx:12–41,76–89`, `frontend/src/pages/results.tsx:47–59`, `frontend/src/pages/credentials.tsx:119–130,167–189`, `src/credentials/store.rs:110–121,538–566`.

#### Kirzner row mapping

The S line numbers and tuples below refer to the historical lane revision at `7a5fb36302d82bb9e9508b301fd804598d2f28be`. D line numbers and tuples refer to the earlier independent working inventory. Read the amendments above for current scores and the corrections described in this report. The two text inventories use different groupings, so a D tuple can appear beside more than one S row. Cell order is CLI, MCP, HTTP API and UI. P = present, S = partial, – = absent, NA = outside the named inventory’s scope.

| S line and outcome | D line and capability | S cells | D cells |
|---|---|---|---|
| 56 Serve workspace and frontend | D excluded startup and frontend delivery as infrastructure | P – P P | — |
| 57 Read application health | D mentioned HTTP health in runtime notes (D90) and excluded it from product rows | – – P – | — |
| 58 Read workspace aggregate | 21 Read workspace overview | – – P S | – – P P |
| 59 Read workspace settings | 22 Read settings | P – P P | P – S P |
| 60 Save workspace settings | 23 Save settings | P – P P | P – P P |
| 61 Save business brief | 24 Save brief | – – P S | – – P P |
| 62 Create research task | 25 Create research handoff | – – P S | – – P – |
| 63 Decide opportunity | 26 Decide opportunity | – – P P | – – P P |
| 64 Create experiment directly | 27 Create experiment with proposal | – – P S | – – P – |
| 65 Create experiment from opportunity draft | 28 Start draft experiment | – – P S | – – P S |
| 66 Revise experiment proposal | 29 Revise proposal | – – P S | – – P – |
| 67 Decide proposal version | 30 Decide proposal | – – P P | – – P P |
| 68 Create preparation handoff | 31 Prepare execution handoff | – – P S | – – P – |
| 69 Attach execution reference | 32 Attach execution | – – P S | – – P – |
| 70 Import self-identifying return | 33 Import execution or task return | – – P S | – – P – |
| 71 Import return scoped to task | 33 Import execution or task return | – – P S | – – P – |
| 72 Review returned materials | 34 Review task return | – – P S | – – P P |
| 73 Reconcile unknown return effects | 35 Reconcile external effects | – – P P | – – P P |
| 74 Record current business action | 36 Record experiment action | – – P S | – – P – |
| 75 Record historical business action | 37 Record historical action | – – P S | – – P – |
| 76 Record observation | 38 Record observation | – – P S | – – P – |
| 77 Decide next step | 39 Decide next action | – – P S | – – P P |
| 78 Adopt learning | 40 Adopt learning | – – P P | – – P P |
| 79 Download original handoff | 41 Download handoff and continuation briefs | – – P P | – – P P |
| 80 Download continuation handoff | 41 Download handoff and continuation briefs | – – P P | – – P P |
| 81 Upload deliverable bytes | 42 File upload and retrieval | – – P – | – – P – |
| 82 Download stored deliverable | 42 File upload and retrieval | – – P P | – – P – |
| 83 Import Markdown into file-backed article library | 45 Import/create article | P – – – | P – S – |
| 84 List stored articles | 44 List and read articles | – – P P | – – P P |
| 85 Read stored article | 44 List and read articles | – – P P | – – P P |
| 86 Create stored article | 45 Import/create article | – – P – | P – S – |
| 87 Update stored article | 46 Update article | – – P – | – – P – |
| 88 Delete stored article | 47 Delete article | – – P – | – – P – |
| 89 Package local approved article to disk | 48 Package article | P – – – | P – S – |
| 90 Prepare stored article packages for approval | 48 Package article | – – P – | P – S – |
| 91 Read stored article package evidence | 50 Inspect package | – – P P | – – P P |
| 92 Package video for manual handoff | 49 Package video | P – – – | P – – – |
| 93 Read platform capability catalog | 43 List publication platforms | – – P P | – – P P |
| 94 Read publishing lifecycle status | 51 Read publication status | S – P S | P – P P |
| 95 Record draft preparation | 53 Prepare supervised draft | P – P – | P – P – |
| 96 Verify draft with read-back | 54 Verify supervised draft | S – P – | P – P – |
| 97 Record unknown draft effects | 55 Flag unknown draft | P – P – | P – P – |
| 98 Reconcile unknown draft effects | 56 Reconcile supervised draft | P – P – | P – P – |
| 99 Review saved draft evidence | 57 Review supervised draft | – – P P | – – P P |
| 100 Record public HTTPS URL against package | 52 Record public URL | P – P P | P – P P |
| 101 List tracked campaigns | 58 List campaigns and view details/assets | – – P P | – – P P |
| 102 Read tracked campaign and channel review state | 58 List campaigns and view details/assets | – – P P | – – P P |
| 103 Preview or download registered campaign image | 58 List campaigns and view details/assets | – – P P | – – P P |
| 104 Import or upsert tracked campaign manifest | 59 Import campaign tracker manifest | P – – – | P – – – |
| 105 Preflight tracked campaign readiness | 60 Preflight campaign tracker | P – – – | P – – – |
| 106 Record tracked channel as posted | 61 Mark channel posted | P – P S | P – P S |
| 107 Reopen tracked channel publication | 62 Reopen posted channel | – – P P | – – P P |
| 108 Approve tracked draft | 63 Approve channel draft | – – P P | – – P P |
| 109 Hold tracked draft | 64 Hold or clear campaign hold | – – P S | – – P P |
| 110 Clear tracked draft hold | 64 Hold or clear campaign hold | – – P P | – – P P |
| 111 Request tracked draft revision | 65 Request campaign revision | – – P P | – – P P |
| 112 Transfer campaign handoff pack to external editor | D58 covers data and assets. D82 can run prefill. D omitted the browser transfer action | – – S P | — |
| 113 Copy stored V2EX package to external editor | D50 covers package retrieval, and D48 covers disk packaging. D omitted the clipboard and editor action | – – S P | — |
| 114 Plan Markdown campaign | 66 Plan and inspect file-based campaign | P – NA NA | P – – – |
| 115 Read Markdown campaign status | 66 Plan and inspect file-based campaign | P – NA NA | P – – – |
| 116 Approve Markdown campaign action hashes | 67 Approve file-based campaign | P – NA NA | P – – – |
| 117 Run approved Markdown campaign actions | 68 Execute or reconcile file-based campaign | P – NA NA | P – – – |
| 118 Reconcile absent Markdown-campaign Bluesky send | 68 Execute or reconcile file-based campaign | P – NA NA | P – – – |
| 119 Check Bluesky route health | 69 Check Bluesky health | P – NA NA | P – – – |
| 120 Prefill provider draft in supervised local browser | 82 Prefill provider draft | P – NA S | P – – – |
| 121 Publish LinkedIn post | 83 Direct LinkedIn publishing | P – – – | P – – – |
| 122 Publish X post or thread from file | 84 Direct X publishing | P – – – | P – – – |
| 123 Publish tracked X channel | 84 Direct X publishing | P – – – | P – – – |
| 124 Publish tracked Bluesky channel | 85 Direct Bluesky publishing/reply | P – – – | P – – – |
| 125 Publish direct Bluesky reply | 85 Direct Bluesky publishing/reply | P – – – | P – – – |
| 126 Collect monitoring snapshots | 70 Collect monitoring | P – – – | P – – – |
| 127 Read monitoring summary | 71 Read monitoring | – – P P | – – P P |
| 128 List credential metadata | 72 List credentials | P – P P | P – P P |
| 129 Create verified manual provider credential | 73 Create/import provider credentials | – – P P | P – S S |
| 130 Replace manual provider credential | 74 Replace/revoke provider credential | – – P P | – – P P |
| 131 Revoke provider credential | 74 Replace/revoke provider credential | – – P P | – – P P |
| 132 Verify existing provider credential readiness | 75 Verify provider credential | – – P P | – – P – |
| 133 Read credential audit events | 76 Read credential audit | – – P S | – – P P |
| 134 Connect LinkedIn account via OAuth | 80 Connect OAuth account | – – P – | – – P S |
| 135 Connect X account via OAuth | 80 Connect OAuth account | – – P P | – – P S |
| 136 Generic credential capture protocol | 81 Import/capture browser session | – – S – | P – S – |
| 137 Unlock or lock owner controls in browser | D71/D72 mention unlocking as access. D omitted the browser-local control lifecycle | NA – NA P | — |
| 138 Bootstrap scoped API bearer | 78 Provision API bearer | P – NA NA | P – – – |
| 139 Import provider credentials from environment | 73 Create/import provider credentials | P – NA NA | P – S S |
| 140 Rotate credential encryption key | 77 Rotate credential master key | P – NA NA | P – – – |
| 141 Import LinkedIn OAuth application | 79 Import OAuth app configuration | P – NA NA | P – – – |
| 142 Import X OAuth application | 79 Import OAuth app configuration | P – NA NA | P – – – |
| 143 Import local protected browser session | 81 Import/capture browser session | P – NA NA | P – S – |

### Tolmap

Both audits use product SHA `5e8740412393c524db749f9a992654ef8adad1f7`. The crosswalk covers all **29 Duhem rows and 37 lane outcomes**. Row-level reconciliation yields the following source coverage.

| Scope | CLI D/P/absent | MCP D/P/absent | HTTP D/P/absent | React D/P/absent | All four with projections | All four direct | Matching all-four contracts |
|---|---|---|---|---|---|---|---|
| Duhem as written (29) | 18/5/6 | 7/3/19 | 15/6/8 | 16/7/6 | 9 | 2 | 0 |
| Reconciled lane scope (37) | 23/1/13 | 8/1/28 | 16/5/16 | 15/12/10 | 4 | 1 | 0 |

The Duhem matrix's 56 direct, 21 partial and 39 absent cells and the lane's 62 direct, 19 projected and 67 absent were recomputed from the tables. Duhem 01/02 originally mark all four direct. The nine Duhem all-four rows reduce to four by removing raw-data HTTP credit from 12/13/14, compact query artifact credit from 17, and splitting the different debt outcomes joined in 20. The remaining four are list (05), freshness (06), debt (22), and impact (25). Only list is direct on all four and even its inputs, status/ordering, output and error representations differ. CLI/MCP matching JSON bytes for chosen inputs is a separate claim.

The lane’s React count includes overlapping curated viewer interactions. Personal HTTP refers to the locally served application.

#### Tolmap row mapping

The tuples are CLI, MCP, personal HTTP and React. D = direct, P = projection and – = absent. The Duhem tuple reflects the grouped source inventory above. The lane tuple reflects the reconciled outcome.

| Duhem row | Lane row and reconciled marks | Adjudication and pinned evidence |
|---|---|---|
| 01 List repos and freshness `DDDD` | 05 List registered repositories `DDDD` | Same list outcome. CLI/MCP emit status per registration and can embed a per-row failure. HTTP and Home emit/render catalogue rows including registrations without maps, with snapshot counts/summaries and descending `indexed_at` ordering, specifically latest completed snapshot time rather than generic attempt activity. Store/status failures can fail the HTTP request. Detailed freshness belongs to 06. `src/main.rs:786–804`, `src/service/personal_web.rs:222–264`, `web/src/routes/CatalogueIndex.tsx:69–108`. |
| 02 Inspect snapshot freshness `DDDD` | 06 Freshness and last attempt `DDPP` | HTTP/React project CLI status. CLI/MCP give checkout commit, latest snapshot, dirty and attempt. HTTP uses catalogue/history summaries or snapshot-relative `/freshness` with requested commit and failure summary. The latter needs a saved snapshot. Remote status uses previously observed head. `src/main.rs:45–56,805–815`, `src/personal.rs:511–549`, `src/service/personal_web.rs:67–94,906–928`, `web/src/components/SnapshotFreshnessNote.tsx:8–35`. |
| 03 Register and index `D–DD` | 03 Register/index committed source `D–DD` | Same primary operation. CLI single source/name or scan with source overrides runs synchronously and can report partial scan failure while keeping successful registrations. HTTP `POST /api/personal/index` accepts provider IDs, deduplicates and queues default scope, returns 202 and batch/job IDs, and can reject invalid/busy inputs. UI submits direct or selected scan rows. `src/personal.rs:12–30,639–664`, `src/service/personal_web.rs:495–503,543–621`, `web/src/components/PersonalRepositorySheet.tsx:13–49`. |
| 04 Scan directories `P–DD` | 04 Discover local roots `P–DD` | CLI `add --scan` is a combined mutation with no preview. HTTP `GET /api/personal/scan?path=` returns ordered roots and registration markers or a path error. React allows selecting candidates and disables registered ones. Source-root/language detection is 02. `src/personal.rs:13–21,639–655`, `src/service/personal_web.rs:344–375`, `web/src/components/PersonalRepositorySheet.tsx:13–49`. |
| 05 Refresh `D–DD` | 08 Refresh registration `D–DD` | CLI name or `--repo`, optional available revision and source overrides, synchronous status then failure if indexing fails. HTTP repository ID, committed HEAD/default scope, 202 job, UI follows job. Busy/failure leaves prior completed snapshot. `src/personal.rs:33–42,395–495`, `src/main.rs:975–980`, `src/service/personal_web.rs:622–632`, `web/src/routes/RepositoryPage.tsx:83–132`. |
| 06 Remove repo `D–DD` | 09 Remove registration and owned data `D–DD` | CLI name resolution, HTTP ID and 204 or active/missing error, UI typed name confirmation. Original checkout preserved. `src/main.rs:970–974`, `src/personal.rs:497–509,553–578`, `src/service/personal_web.rs:322–343`, `web/src/routes/RepositoryPage.tsx:105–137`. |
| 07 Snapshot history `––DD` | 07 Retained snapshot history `––DD` | Exact snapshot IDs distinguish repeats of the same commit. Unreadable entries can appear without reopen, unknown repository errors, personal mode supplies refresh/remove but no snapshot delete/disconnect. CLI status only latest. `src/service/personal_web.rs:265–321`, `web/src/routes/RepositoryPage.tsx:65–137`. |
| 08 Read exact/latest saved map `P–DD` | 14 Retrieve map document `––DP` | CLI artifact path is input to analysis and build produces a new artifact. Neither returns the selected raw saved document. HTTP emits JSON bytes, no-store, commit/digest headers and repository ID on exact snapshot route. React renders browser data without a primary raw export action. Explicit HTTP `commit` must equal the resolved commit even though the underlying CLI resolution permits unambiguous prefixes. `src/query.rs:18–33`, `src/personal.rs:222–262`, `src/service/personal_web.rs:709–740,857–904`, `web/src/data/queries.ts:162–224`. |
| 09 Read job `––DD` | 11 Inspect job `––DD` | Web-owned job ID, persisted state readback, unknown ID 404. A nonterminal job without live control is presented as `failed/server_stopping`. React polls by job ID. CLI attempt status is a different record. `src/service/personal_web.rs:633–655`, `web/src/api/useJobProgress.ts:75–152`. |
| 10 Read batch progress `––DD` | 10 Inspect batch `––DD` | Batch ID, persisted snapshots, unknown/empty 404, reloadable React links and polling. CLI scan is synchronous and exposes no batch lookup. `src/service/personal_web.rs:693–707`, `web/src/routes/BatchProgressView.tsx:10–36`. |
| 11 Cancel or retry job `––DD` | 12 Cancel `––DD`, 13 Retry `––DD` | Cancel requests stop and returns current state, so poll for terminal result. Confirmation is in UI. Retry uses a known prior job and extant registration and returns a new one-job BatchIndexResponse (200 on this handler, unlike add/refresh 202). HTTP lacks an explicit failed-status prerequisite, UI offers retry on eligible failure views. CLI refresh starts from repo identity. `src/service/personal_web.rs:656–692`, `web/src/routes/IndexJobView.tsx:346–394,520–581`. |
| 12 District overview `DDPP` | 18 Summarize/coverage `DD–P` | HTTP map/catalogue contain inputs or counts, with no endpoint returning computed overview. React district/folder index and Map quality overlap without the structured topology/coverage result and query limit. `src/query.rs:353–397`, `src/service/personal_web.rs:105–120,906–931`, `web/src/components/phone/SheetCards.tsx:137–309`. |
| 13 Locate file/symbol `DDPP` | 19 Locate file/symbol `DD–P` | District symbols endpoint has district selector and data, no target lookup or suggestions. Browser search selects districts/files/loaded symbols and has different matching and coverage. CLI/MCP `where` have qualified search and structured no-match/suggestions. `src/query.rs:202–352`, `src/service/personal_web.rs:914`, `web/src/components/SearchBox.tsx:45–75`, `web/src/routes/MapView.tsx:440–549`. |
| 14 Direct imports `DDPP` | 20 Imports/importers `DD–P` | Raw HTTP edges require client computation. React Imports/Imported by shows adjacency but lacks CLI per-direction limit/envelope and uses its own ranking/caps in the viewer. CLI uses path/direction and counts omitted results. Symbol references are separate. `src/query.rs:433–495`, `src/service/personal_web.rs:105–120,906–931`, `web/src/components/phone/SheetCards.tsx:429–633`, `web/src/map/graph.ts:75–94`. |
| 15 Find import path `DD––` | 21 Find mapped import path `DD–P` | Duhem missed React: two-file selection calls `findRoute`, with directed, reverse and undirected fallback and interactive result. Browser refuses a repeated anchor. CLI supports a same-file result and structured identity, limit/truncation, and no-match output. No HTTP query. Exact-pin browser journey for this action unverified. `src/query.rs:398–430`, `web/src/routes/MapView.tsx:839–863,944–948`, `web/src/map/graph.ts:44–68`. |
| 16 Read retained source `––DD` | 17 Immutable source file `––DD` | Explicit commit and safe relative path, regular Git blobs, 1 MiB limit. JSON outcomes ready/missing/expired/unsupported/large/binary and resolver/validation HTTP failures. UI adds pinned identity checks, line ranges and read-only navigation. `src/service/personal_web.rs:906–920`, `src/source.rs:11–138`, `web/src/reader/SourceReader.tsx:70–179`. |
| 17 Provenance and symbols `PPDD` | 15 Provenance `––DP`, 16 District symbols `––DP` | Both HTTP artifacts are direct. CLI/MCP compact identity/lookup fields do not retrieve either artifact. CLI build can generate district files but lacks artifact getter. React validates pinned provenance and renders district symbols (lazy personal/embedded curated). These are projections of the separate artifact interfaces. Curated page commit link also overlaps provenance, with no provenance API. `src/query.rs:77–84`, `src/service/personal_web.rs:906–915`, `web/src/data/queries.ts:226–284`, `web/src/reader/SourceReader.tsx:70–179`, `scripts/curated-maps/curate.py:257–271`. |
| 18 Structural change comparison `DPPP` | 25 Change impact `DPPP` | CLI checkout/working tree or repo/map/base/head selectors, source knobs, target, thresholds/advisory and 0/1/2/3 meanings. MCP fixes advisory+JSON, retains target, omits threshold fields. HTTP/React need full committed IDs and a retained base map, with head from retained Git source (not necessarily a retained head map), thresholds/advisory, no target/source overrides, provenance wrapper, verdict in success response. The previous report's runtime word “read-only” describes the operation's domain, not disk effects: the service persists comparison cache. `src/main.rs:274–328`, `src/mcp.rs:122–127,179–188`, `src/service/personal_web.rs:789–812`, `src/comparison.rs:10–76,111–179`, `web/src/comparison/ComparisonPanel.tsx:9–71`. |
| 19 Structural debt `DDPP` | 22 Debt at one map `DDPP` | CLI/MCP shared filtered report (MCP JSON only), including scope, kinds, path, district, top, cycle evidence and partition input. HTTP/React built-in unfiltered debt lens and overlay; this is a narrower output/contract. `src/main.rs:329–372`, `src/mcp.rs:18–34,179–188`, `src/service/personal_web.rs:922`, `src/service/debt.rs:14–64`, `web/src/lens/LensPanel.tsx:10–75`. |
| 20 Compare debt or measure series `DPPP` | 23 Pairwise debt `D–PP`, 24 Debt series `DD––` | Bundle generated a misleading all-four row. `debt diff` accepts saved reports and exits 2 on invalid/incompatible reports. Web compares retained snapshots with renames/base-frame projection and emits a lens comparison. CLI commit-range series includes baseline, optional first-parent and versioned points. MCP `debt_series` has that same analysis with forced JSON. It exposes no diff. HTTP/UI two-point lens comparison provides no series. `src/main.rs:25–42,951–964`, `src/mcp.rs:18–34`, `src/debt.rs:2330–2368`, `src/debt/series.rs:183–263`, `src/service/personal_web.rs:829–856`, `src/service/debt.rs:14–64`. |
| 21 List and resolve lenses `P–DD` | 26 List saved lenses `––DD`, 27 Resolve/validate lens `D–PP` | No CLI listing. HTTP lists committed eligible names, UI adds built-in debt as a computed choice. CLI accepts an arbitrary eligible lens file and selected map, exit 1 unresolved/target violation and 2 invalid/unreadable. HTTP/UI resolve a named committed lens with structured result and rename context, 404 missing/expired and 422 invalid/unreadable. `src/main.rs:432–452,1230–1252`, `src/service/personal_web.rs:923,929`, `src/service/lens.rs:12–94,207–242`, `web/src/lens/LensPanel.tsx:10–75`. |
| 22 Compare lenses `––DD` | 29 Compare saved lenses `––DD` | Both snapshots retained. One name across commits or two names at one commit. Reject heterogeneous names across two commits. UI checks base identity and exposes change selection. No CLI/MCP equivalent. `src/service/personal_web.rs:813–828`, `src/service/lens.rs:138–205`, `web/src/lens/LensComparisonPanel.tsx:12–104`. |
| 23 Suggest lenses `D–––` | 28 Suggest starters `D–––` | Selected map, deterministic TOML to stdout/out directory, skipped suggestions diagnostics, invalid I/O exit 2. `src/main.rs:452–474,1254–1278`, `src/lens_suggest.rs`. |
| 24 Validate/build org `D–––` | 31 Manifest validation `D–––`, 32 Org map build `D–––` | Distinct CLI outcomes: manifest validation and diagnostic exit 2 vs pinned member build/reuse with clone/map roots, output, skew/unresolved/external edges and input/internal failure. No org API/view. `src/main.rs:476–502,1279–1298`, `src/org.rs`. |
| 25 Build/export/render offline `D––P` | 01 Build/export map `D–––`, offline viewing excluded | CLI build accepts checkout, retained source or graph, with name required for graph and explicit source inputs as applicable, writes map/symbol artifacts. React viewer consumes artifacts and offers no equivalent builder. Old HTML viewer is a separate standalone/reference surface, outside the four columns. Current React exploration is 33 and rendering saved data overlaps 14/16. `src/main.rs:92–189,982–1126`, `README.md:40–54,86–93`, `viewer/template.html:238–239`. |
| 26 Extraction/detection `D–––` | 02 Detect roots/languages `D–––`, 34 Dump graph `D–––`, 35 Dump blend `D–––` | Three outcomes: diagnostic source candidates, candidate extraction graph JSON, blended/pruned weighted graph JSON. Detect selects checkout or retained source, dump-graph accepts reference modes and scope, dump-blend scope/prune variant. Automatic detection during indexing does not expose detect's report. `src/main.rs:201–250,261–273,1128–1177,1192–1226`. |
| 27 Compare pipeline outputs `D–––` | 36 Placement/modularity parity `D–––` | CLI `parity REFERENCE CANDIDATE`, unused accepted `--idf-names`, limit failures exit 1. Offline CI thresholds measure map quality, unrelated to interface parity. `src/main.rs:251–260,1178–1191`, `.github/workflows/ci.yml:225–236`. |
| 28 Polyglot report `D–––` | 37 Polyglot extraction/projection `D–––` | CLI checkout source/detection, resolution/prune settings and JSON output with summary. Empty selection fails. `src/main.rs:387–411,1299–1331`. |
| 29 Publish/browse curated maps `P––D` | Publishing excluded. Visitor overlap 14, 16, 33 | Split curator/operator workflow from browser. Hidden Linux `build-curated` is an internal mapper. Python stages, refreshes and withdraws; Pages publication is operator work. Visitor HTML embeds the map/symbol data, links to the commit, and serves a static directory distinct from personal registrations; the directory is real source-backed behavior but outside the lane's personal-operation denominator. No personal domain API or CLI publication endpoint. The release/deployment status of the curated site was unverified. `src/main.rs:191–200`, `scripts/curated-maps/curate.py:257–319,501–547`, `docs/design/public-maps/curation.md:3–7,21–48`, `web/src/curated/main.tsx:13–163`. |
| No independent Duhem row | 30 Walkthrough `–––D` | Viewer selects named lens path and steps stops, updates URL and frames targets/hops. Resolve output contains stops but does not implement interaction. Duhem 21 broadly covers overlay; dedicated journey is newly counted. `web/src/routes/MapView.tsx:1030–1060`, `web/src/lens/LensWalkthrough.tsx`. |
| No independent Duhem row | 33 Interactive explorer `–––D` | Normal viewer gestures, layers, selection and navigation form a separate React operation. Curated viewer overlaps with fewer controls. Duhem 25/29 partly overlap as viewers. `web/src/routes/MapView.tsx:440–549,1133–1224`, `web/src/curated/main.tsx:25–109`. |

All 29 Duhem rows and all 37 lane rows are accounted for. Six split bundles add seven rows (11, 17, 20, 21, 24, 26). Curator publication/browsing ceases to be a standalone counted row (29), and two standalone interaction rows enter (30 and 33). The “freshness” part of Duhem 01 points to Duhem 02 / lane 06 without a second count. Excluded on both sides are launch/transport (`web`, `mcp`, readiness, asset delivery), hidden credential bridge and diagnostics, internal `worker`, and bindings generation. Also exclude frozen Python/vanilla viewer, legacy/fixture/hosted UI paths without personal endpoints, device variants and presentation controls, deployment and provisioning. Personal history explicitly nulls snapshot deletion/disconnect, and personal router rejects `/api/index` and supplies no auth, job SSE or hosted connection-management operation. See `src/main.rs:58–91,191–200,1332–1350`, `src/service/personal_web.rs:96–129,265–321`, `web/src/api/useJobProgress.ts:75–152`, `web/src/host.ts:14–32`.

#### Tolmap release and verification evidence

The audited manifests identify 0.2.0 and include nine MCP tools. The probed install is 0.1.0 and rejected MCP at help discovery. The published 0.2.3 tag points to `ce9abeb4d76eb8f0f6f1a5ad7f439138b402844f` on a diverged source history. Its tagged command definitions lack the audited MCP entry point and the debt-series subcommand. The release binary has no independent execution evidence here. `Cargo.toml:1–7`, `npm/tolmap/package.json:1–10`, `src/mcp.rs:18–36`. [0.2.3 command definitions](https://github.com/onsager-ai/tolmap/blob/ce9abeb4d76eb8f0f6f1a5ad7f439138b402844f/src/main.rs#L20-L72) · [Release publication](https://github.com/onsager-ai/tolmap/actions/runs/46373217621)

Pinned CI covers nine MCP tools, selected CLI/MCP byte equality and argument errors, personal API boundaries, a personal-library browser journey and selected packaged consumer checks. HTTP/UI selectors, permission boundaries and error representations differ. No exact-pin dedicated Viewer or Curated run was identified. `tests/mcp.rs:134–397,411–443`, `tests/personal_web.rs:114–1041`, `.github/workflows/ci.yml:205–236,1380–1444`, `scripts/npm-consumer-check.sh:76–151`. [Pinned CI](https://github.com/onsager-ai/tolmap/actions/runs/47517459487) · [Pinned npm consumer checks](https://github.com/onsager-ai/tolmap/actions/runs/47246673657)

### Semon

The lane self-audit comparison is pending. The independently pinned Viewer remains in the census during the pause on web work. Ostrom’s display of selected Semon results is a delegated projection. The source audit and retained CI evidence above stand independently of the missing comparison.

### Ostrom

Ostrom accepted the reconciliation of all 80 lane capabilities and 85 Duhem inventory rows. The comparison uses Ostrom source `6d7819a407ef7ac3393043b457507dc39beb169c` and its self-audit at `4000e7ad3a3e72e3069f563b47e100b52e46969f`. The independent inventory above still uses `93c2c6d0c1055d5248f2fa72fb670f5893d64c15` and its original scoring. The intervening change in #978 adds indexes and batches T3 reconciliation writes, which can affect refresh timing. The interface entry points, permissions, dashboard and CI definitions used here are identical at the two source pins. The earlier CLI/daemon observation remains tied to `2ec299704b54447342bed7cd47d9bae02b754c53`. Exact-pin execution, authenticated MCP discovery and owner dashboard behavior remain unverified for this comparison. The MCP delivery and UX audit have their own acceptance evidence. [Source pin](https://github.com/onsager-ai/ostrom/tree/6d7819a407ef7ac3393043b457507dc39beb169c) · [Original self-audit](https://github.com/onsager-ai/ostrom/blob/4000e7ad3a3e72e3069f563b47e100b52e46969f/docs/audits/interface-parity-6d7819a4.md) · [#978 source diff](https://github.com/onsager-ai/ostrom/compare/93c2c6d0...6d7819a4) · [Reconciliation write loop](https://github.com/onsager-ai/ostrom/blob/6d7819a407ef7ac3393043b457507dc39beb169c/src/platform/t3-supervisor.ts#L277)

| Counting rule on lane scope | CLI | MCP | Private HTTP | v2 UI |
| --- | ---: | ---: | ---: | ---: |
| Original Ostrom self-audit | 42/56 | 5/56 | 77/80 | 51/80 |
| Reconciled dedicated entry points or views | 41/56 | 5/56 | 77/80 | 30/80 |
| Reconciled dedicated or usable record projections | 50/56 | 6/56 | 77/80 | 50/80 |

The CLI count gains eight projections over the original mixed scoring. Nine projections contribute to the final usable count because the original 42 already included the current-goal subset in CAP-08. MCP has five dedicated tools, including the pending decision list for CAP-14, plus the usable goal records embedded in the lane list. A dedicated entry point can still narrow arguments or records. The 56 CLI and MCP rows exclude the 24 owner-only controls in CAP-57–80. Those 24 remain in scope for HTTP and UI. These counts measure source presence at the named scope. Contract compliance follows the rubric findings above.

#### Resolved row differences

All Ostrom path and line anchors in this subsection refer to `6d7819a407ef7ac3393043b457507dc39beb169c`. Unqualified platform file names are under `src/platform/`.

| Capability | Reconciled source evidence |
| --- | --- |
| CAP-28 policy events, CAP-42 Factory analytics, CAP-49 fleet hosts, CAP-50 waits, CAP-52 GitHub checks, CAP-53 agents, CAP-54 runs | CLI `status` returns usable readouts for open policy events, fixed Factory metrics, hosts, open waits, selected check records, recent/live agents and live/latest/stalled runs via the health summary. Count each as a projection. `cli.ts:657–658`, `api.ts:317–329`, `policy-observer.ts:76–121`. |
| CAP-51 linked T3 PRs | CLI `digest` includes linked PR records with a last wake in JSON and Markdown. This corrects the inventory attribution to `status`. `cli.ts:657–663`, `digest.ts:73,94–97,132–137`. |
| CAP-08 goal list and CAP-09 measured lane goal | CLI's goal list covers active lanes and latest incomplete goals. MCP `list_lanes` includes sanitized current-goal records with lane, statement, metric, target and week. Count CAP-08 as a projection on both. CAP-09 still lacks an MCP lane selector and independently evaluated measured metric. `cli.ts:763–777`, `status-mcp.ts:24–29,128`, `status-mcp-sanitize.ts:57–65,107–121`, `api.ts:461–469`. |
| CAP-14 decision list and other MCP summaries | `list_open_decisions` is the dedicated MCP decision-list tool and returns sanitized pending records. CLI and HTTP also support filtering. Policy, spend, adoption, fleet hosts, waits, agents and runs appear in MCP as totals or availability only, so they add zero usable rows. `cli.ts:710–713`, `api.ts:361–363`, `status-mcp.ts:15–31,129`, `status-mcp-sanitize.ts:69–103,159–186`. |
| CAP-40 native Semon spend rollups | CLI invokes Semon locally. HTTP serves cached or summarized spend and Semon analytics under separate operations. `cli.ts:1190–1194`, `api.ts:199,261`. |
| CAP-45 merged PR sync and CAP-48 adoption collection | CLI PR sync reads configured repositories and a lookback window, then posts `{prs}`. The private HTTP upload accepts an already collected payload. Full adoption collection runs from CLI. Private HTTP offers callable Kirzner and feed subcollectors, plus separate raw adoption ingest. The subcollectors are partial coverage for CAP-48. Counting them as presence would yield 78/80, while the agreed count for complete HTTP operations is 77/80. `cli.ts:525–606,821–827,1273–1279`, `api.ts:62–63,191–194,241–249,715–743`. |
| CAP-43 owner interaction rollups and CAP-44 Worker pilot attempts | CLI digest exposes daily interaction totals, short of the named breakdown. UI pilot metrics are grouped by tier and failure reason. HTTP supplies individual attempt records and filters for host, job kind, tier, bucket and days. The UI loses CAP-44 under the usable-record rule. `digest.ts:85–97,146–148`, `api.ts:195,203–212`, `store.ts:2938`, `dashboard-v2.html:4272–4286`. |
| CAP-52 GitHub PR checks and CAP-37 pricing pilot | System Activity shows usable check records merged with linked T3 PRs, resolving D07's UI unknown. The spend and pilot acceptance views serve separate reads. No active v2 pricing-pilot report view was located for D23. `dashboard-v2.html:3422–3448,3503–3509,3655–3658,3710,4277–4286`, `cli.ts:817`, `api.ts:256–258`. |
| CAP-64 owner resolution, CAP-65 retract and CAP-77–80 lifecycle | The owner API accepts approve, defer and reject, with optional answer text for reply. The browser submits a reply as approval with text. The API supports retract and all four session lifecycle actions. The UI offers settle, unsettle and archive. The UI gaps are retract and unarchive. `m4-control.ts:20,34,263–290,335–370`, `dashboard-v2.html:4843–4846,4906,4948–4969,6858–6859,6873`. |
| D82 connector setup | Machine pair/start and pair/poll account for the connector-side HTTP operations. Local diagnostics, credential renewal and owner pairing decisions have distinct contracts. `ostrom-cli.ts:8–12`, `connector-cli.ts:115–140`, `connector-check.ts:58`, `connector-edge.ts:317–379`. |

Decision verification by decision ID and by audit ID split into CAP-16 and CAP-17. Their HTTP handlers begin at `api.ts:384` and `api.ts:374` respectively. Decision show starts at `api.ts:385`. The CLI answer and verify branches start at `cli.ts:716,725`. The goal-self methods are recognized at `api.ts:432–439` and dispatched at `api.ts:444–445`.

#### Owner boundaries and gap closure

All 24 CAP-57–80 rows have substantive owner boundaries under E01. Six owner reads require verified owner access. The other 18 cover confirmation issuance and protected mutations. Pairing, unlinking and T3 session actions are reserved for the verified owner. Production owner decisions also bind confirmation to the owner subject and browser origin. CAP-56, the orchestrator host catalog, stays in all four denominators because its route uses proxy access without the owner-only route check. `AGENTS.md:11–15`, `api.ts:141–175`, `m4-write-policy.ts:95–118,202–236`, `m4-control.ts:185–240,263–290,369–381`.

The audit documents 16 scope exclusions. At the source pin **0/16** have both a registry entry and a required CI comparison under IP-04. The owner enforcement above already exists in source. Ostrom's December 7 P0 plan is to codify E01–E16 in the registry and CI parity gate, beginning with CLI/MCP. P1 covers lane and check-in work, and P2 covers remaining UI/HTTP gaps. These remain plans. The exact-pin CI and agent configuration runs passed their existing gates. Neither includes the planned parity comparison. `.github/workflows/ci.yml:17,55–67,71–82,86–123`. [Ostrom gap closure plan](https://github.com/onsager-ai/ostrom/blob/4000e7ad3a3e72e3069f563b47e100b52e46969f/docs/audits/interface-parity-6d7819a4.md#gap-closure-plan) · [Exact-pin CI](https://github.com/onsager-ai/ostrom/actions/runs/47525178251) · [Agent configuration CI](https://github.com/onsager-ai/ostrom/actions/runs/47525178270)

Eleven Duhem rows sit wholly outside the lane census. E13 covers D01 machine liveness, while CAP-01 still includes user-facing health. E14 covers raw ingest and producer plumbing in D10/D11/D16/D22/D24/D25. E06/E08 cover D82 connector setup, E09 covers D83 outbox OAuth, E10 covers D84 Telegram trial and E02–E05 cover D85 startup and status authorization. E15 excludes upload and source-specific collector components of D08/D20 while keeping their full CLI operations in CAP-45/CAP-48. E07, E11, E12 and E16 cover local credential provisioning, an inbox trial, legacy binaries and the paused native preview. `api.ts:140,196–197,203–212,251–261,592–595,709–710,785–789`, `cli.ts:809–834,1014,1055–1124,1180–1188`, `status-mcp.ts:188–224`, `connector-cli.ts:115–140`, `package.json:10–18`, `apps/ios/README.md:3–6,11–20,25–32`. [Lane exclusions E01–E16](https://github.com/onsager-ai/ostrom/blob/4000e7ad3a3e72e3069f563b47e100b52e46969f/docs/audits/interface-parity-6d7819a4.md#L128-L143)

#### Ostrom row mapping

D01–D85 refer to the Duhem Ostrom inventory rows above in table order. CAP rows that share a Duhem row distinguish contracts or outcomes grouped in the inventory. CAP-01 combines D02/D03. D21, D38, D40 and D43 each split into two capabilities, and D74 splits into four. With the 11 rows outside lane scope, this reconciles 85 Duhem rows to 80 lane rows.

The four cell positions are CLI, MCP, private HTTP and v2 UI. **D** is a dedicated entry point or view, **P** a usable projection or subset, **A** aggregate information only, **S** an incomplete write with callable suboperations, **X** the E01 scope exclusion and **–** missing. The lane originally used D for all its counted cells. The path prefixes below point to `src/platform/cli.ts` (c), `src/platform/status-mcp.ts` (m), `src/platform/api.ts` (h) and `src/platform/dashboard-v2.html` (u) at the Ostrom comparison pin.

| Lane | Capability | Duhem | Original lane | Reconciled | Pinned entry points |
| --- | --- | --- | --- | --- | --- |
| CAP-01 | Read platform status | D02, D03 | `DDDD` | `DDDP` | `status` c:657 · `status_summary` m:127 · `GET /health/summary` h:317 / `GET /dashboard` h:282 · `Overview and health readouts` u:3195, u:3503 |
| CAP-02 | Read digest by window | D26 | `DDDD` | `DDDD` | `digest` c:659 · `read_latest_digest` m:131 · `GET /digest` h:331 · `Digest window` u:2286 |
| CAP-03 | List lanes | D39 | `DDDD` | `DDDD` | `lane list` c:754 · `list_lanes` m:128 · `GET /lanes` h:399 · `Lane directory` u:5171 |
| CAP-04 | Read one lane | D40 | `D–DD` | `D–DP` | `lane show` c:756 · `GET /lanes/{slug}` h:470 · `Lane profile` u:6485 |
| CAP-05 | Read lane activity and linked PRs | D40 | `––DD` | `––DD` | `GET /lanes/{slug}/detail` h:450 · `Lane timeline and PRs` u:5761, u:6485 |
| CAP-06 | Create lane | D41 | `D–D–` | `D–D–` | `lane create` c:749 · `POST /lanes` h:400 |
| CAP-07 | Update lane | D42 | `D–D–` | `D–D–` | `lane update` c:758 · `PUT /lanes/{slug}` h:438 |
| CAP-08 | List goals | D43 | `D–DD` | `PPDP` | `goal get` c:763 (active lanes and incomplete goals) · `GET /goals` h:402 · `Lane directory goals` u:5171 |
| CAP-09 | Read a lane goal and measured metric | D43 | `D–DD` | `D–DP` | `goal get <slug>` c:763 · `GET /lanes/{slug}/goal` h:461 / `GET /goals?lane=…` h:402 · `Lane goal from detail` u:6485, u:6503 |
| CAP-10 | Set goal | D44 | `D–D–` | `D–D–` | `goal set or goal-self set` c:780, c:786 · `PUT /lanes/{slug}/goal` h:471 / `POST /lanes/{slug}/goal/self` h:444 |
| CAP-11 | Complete goal | D45 | `D–D–` | `D–D–` | `goal complete or goal-self complete` c:782, c:788 · `POST /lanes/{slug}/goal/complete` h:472 / `POST /lanes/{slug}/goal/self` h:445 |
| CAP-12 | Read goal audit history | D46 | `D–D–` | `D–D–` | `goal audit` c:784 · `GET /goals/audit` h:409 (socket only) |
| CAP-13 | Run goal drift audit | D47 | `D–D–` | `D–D–` | `goal audit-drift` c:1166 · `POST /goals/audit-drift` h:416 |
| CAP-14 | List decisions | D32 | `DDDD` | `DDDP` | `decision list` c:710 · `list_open_decisions` m:129 (pending only) · `GET /decisions` h:362 · `Owner inbox and history` u:4990, u:5091 |
| CAP-15 | Read one decision | D33 | `D–DD` | `D–DP` | `decision show` c:714 · `GET /decisions/{id}` h:385 · `Selected decision from inbox records` u:5072 |
| CAP-16 | Verify decision by decision ID | D38 | `D–D–` | `D–D–` | `decision verify` c:746 · `GET /decisions/{id}/verify` h:384 |
| CAP-17 | Verify owner decision audit by audit ID | D38 | `DDD–` | `DDD–` | `decision verify --audit` c:725 · `decision_verify` m:130 · `GET /decisions/audit/{auditId}` h:374 (socket only) |
| CAP-18 | Create decision | D34 | `D–D–` | `D–D–` | `decision create or decision-self stdin` c:665, c:681 · `POST /decisions` h:363 / `POST /decisions/self/create` h:365 |
| CAP-19 | Resolve or retract a lane's own decision | D35 | `D–D–` | `D–D–` | `decision resolve or decision-self stdin` c:672, c:681 · `POST /decisions/{id}/self-resolve` h:369 |
| CAP-20 | Record approval or rejection on privileged socket | D36 | `D–D–` | `D–D–` | `decision answer` c:716 · `POST /decisions/{id}/answer or /decide` h:390 |
| CAP-21 | Supersede decision | D37 | `D–D–` | `D–D–` | `decision supersede` c:721 · `POST /decisions/{id}/supersede` h:396 |
| CAP-22 | List checkpoints | D27 | `D–DD` | `D–DP` | `checkpoint list` c:701 · `GET /checkpoints` h:340 · `Lane activity feed` u:6490 |
| CAP-23 | Add checkpoint | D28 | `D–D–` | `D–D–` | `checkpoint add` c:484 · `POST /checkpoints/self` h:336 |
| CAP-24 | List announcements | D29 | `D–DD` | `D–DP` | `announcement list` c:497, c:705 · `GET /announcements` h:350 · `Announcement feed` u:6106, u:6439 |
| CAP-25 | Publish announcement | D30 | `D–D–` | `D–D–` | `announcement create` c:489 · `POST /announcements/self` h:346 |
| CAP-26 | Mark announcement read per lane | D31 | `D–D–` | `D–D–` | `announcement read` c:495 · `POST /announcements/{id}/self-read` h:356 |
| CAP-27 | List policy rules | D48 | `D–D–` | `D–D–` | `policy list` c:835 · `GET /policy/rules` h:475 |
| CAP-28 | Read policy events | D49 | `––DD` | `PADP` | `GET /policy/events` h:476 / `health summary` h:317 · `Open alerts from health` u:5195 |
| CAP-29 | List reminders | D50 | `D–DD` | `D–DD` | `reminder list` c:840 · `GET /reminders` h:478 · `Reminders inbox` u:4990, u:5091 |
| CAP-30 | Sync reminders | D51 | `D–D–` | `D–D–` | `reminder sync` c:837 · `POST /reminders/sync` h:477 |
| CAP-31 | List friction | D52 | `D–DD` | `D–DP` | `friction list` c:847 · `GET /friction` h:480 · `Open friction` u:3505, u:4695 |
| CAP-32 | Record friction | D53 | `D–D–` | `D–D–` | `friction log (dispatches friction add)` c:842 · `POST /friction` h:481 |
| CAP-33 | Update friction | D54 | `D–D–` | `D–D–` | `friction update` c:849 · `PATCH /friction/{id}` h:484 |
| CAP-34 | List budgets | D55 | `D–DD` | `D–DP` | `budget list` c:803 · `GET /budgets` h:488 · `Budget readout from health` u:4698 |
| CAP-35 | Set budget | D56 | `D–D–` | `D–D–` | `budget set` c:792 · `PUT /budgets` h:489 |
| CAP-36 | Read spend summary | D21 | `D–DD` | `DADP` | `spend summary` c:805 · `GET /spend/summary` h:261 · `Spend by period` u:3710 |
| CAP-37 | Read pricing pilot report | D23 | `D–D–` | `D–D–` | `spend pricing-pilot` c:817 · `GET /spend/pricing-pilot` h:257 |
| CAP-38 | Read Semon analytics | D12 | `––DD` | `––DD` | `GET /semon/analytics` h:199 · `Semon analytics` u:6145, u:6156 |
| CAP-39 | Read Semon parity evidence | D13 | `D–D–` | `D–D–` | `semon parity` c:819 · `GET /semon/parity` h:200 |
| CAP-40 | Read native Semon team spend rollups | D21 | `D–––` | `D–––` | `spend query-semon` c:1190 |
| CAP-41 | Sync Semon analytics | D14 | `D–D–` | `D–D–` | `semon sync` c:1197 · `POST /semon/sync` h:712 |
| CAP-42 | Read factory analytics | D17 | `––DD` | `P–DP` | `GET /factory and /analytics/summary` h:215 · `Analytics views` u:4666 |
| CAP-43 | Read owner interaction rollups | D09 | `––DD` | `A–DP` | `GET /owner-interactions` h:195 / `GET /factory` h:215 · `Owner interaction trend` u:2473, u:3143 |
| CAP-44 | Read Worker pilot attempts | D15 | `––DD` | `––DA` | `GET /pilot-attempts` h:205 / `GET /analytics/summary` h:224 · `Pilot aggregates from factory analytics` u:4268 |
| CAP-45 | Sync merged PRs from tracked repositories | D08 | `D–––` | `D–––` | `factory sync-merges` c:821 |
| CAP-46 | Read adoption summary | D18 | `D–DD` | `DADD` | `adoption summary` c:634 · `GET /adoption` h:236 · `Adoption panel` u:6658 |
| CAP-47 | Read adoption detail | D19 | `––DD` | `––DD` | `GET /adoption/detail` h:240 · `Adoption drill-down` u:6683 |
| CAP-48 | Collect adoption from configured sources | D20 | `D–––` | `D–S–` | `adoption collect` c:1273 |
| CAP-49 | Read fleet host status | D04 | `––DD` | `PADP` | `GET /hosts` h:187 / `health summary` h:317 · `Fleet host readout` u:4714, u:7669 |
| CAP-50 | Read open T3 waits | D05 | `––DD` | `PADP` | `GET /waits` h:188 / `health summary` h:317 · `Wait list from health` u:3390 |
| CAP-51 | Read linked T3 PRs | D06 | `––DD` | `P–DP` | `GET /prs` h:189 · `Operations PR list` u:3505 |
| CAP-52 | Read GitHub PR checks | D07 | `––DD` | `P–DP` | `GET /github/prs` h:190 / `health summary` h:317 · `Operations PR status` u:3507 |
| CAP-53 | List agents | D57 | `––DD` | `PADP` | `GET /agents` h:491 / `health summary` h:317 · `Fleet sessions from health` u:5265 |
| CAP-54 | List runs | D58 | `––DD` | `PADP` | `GET /runs` h:497 / `health summary` h:317 · `Active and stalled runs` u:3655 |
| CAP-55 | Link run to a Semon session | D59 | `D–D–` | `D–D–` | `run link-semon` c:801 · `PUT /runs/{id}/semon-session` h:493 |
| CAP-56 | List orchestrator hosts and capabilities | D60 | `––DD` | `––DD` | `GET /m4/hosts` h:167 · `Control host list` u:6941 |
| CAP-57 | List projects on a host | D61 | `XXDD` | `XXDD` | `GET /m4/hosts/{host}/projects` h:156 · `Project selector` u:7012 |
| CAP-58 | List models on a host | D62 | `XXDD` | `XXDD` | `GET /m4/hosts/{host}/models` h:156 · `Model selector` u:7012 |
| CAP-59 | List live sessions on a host | D63 | `XXDD` | `XXDD` | `GET /m4/hosts/{host}/sessions` h:156 · `Live session list` u:7020 |
| CAP-60 | Read operator audit | D64 | `XXDD` | `XXDD` | `GET /m4/audit` h:175 · `Audit feed` u:7272 |
| CAP-61 | Read connector credential policy | D65 | `XXDD` | `XXDD` | `GET /m4/settings` h:158 · `Settings card` u:7192 |
| CAP-62 | List pending connector pairings | D66 | `XXDD` | `XXDD` | `GET /m4/connector-pairings` h:159 · `Pairing queue` u:7116 |
| CAP-63 | Request a confirmation | D67 | `XXDD` | `XXDD` | `POST /m4/confirmations` h:141 · `Confirmation step` u:4891, u:6757 |
| CAP-64 | Resolve an owner decision (approve, defer, reject or reply) | D68 | `XXDD` | `XXDD` | `POST /m4/decisions/{id}/resolve` h:141 · `Decision quick actions` u:4906, u:4968 |
| CAP-65 | Retract an owner decision | D69 | `XXD–` | `XXD–` | `POST /m4/decisions/{id}/retract` h:141 |
| CAP-66 | Start direct host pairing | D75 | `XXDD` | `XXDD` | `POST /m4/hosts/pair/start` h:141 · `Start pairing` u:7080 |
| CAP-67 | Complete direct host pairing | D76 | `XXDD` | `XXDD` | `POST /m4/hosts/{host}/pair/complete` h:141 · `Complete pairing` u:7196 |
| CAP-68 | Enable or revoke full host access | D77 | `XXDD` | `XXDD` | `POST /m4/hosts/{host}/full-access` h:141 · `Full-access toggle` u:7259 |
| CAP-69 | Unlink host | D78 | `XXDD` | `XXDD` | `POST /m4/hosts/{host}/unlink` h:141 · `Unlink host` u:7261 |
| CAP-70 | Update connector credential expiry cap | D79 | `XXDD` | `XXDD` | `POST /m4/settings` h:141 · `Save expiry cap` u:7175 |
| CAP-71 | Approve connector pairing | D80 | `XXDD` | `XXDD` | `POST /m4/connector-pairings/approve` h:141 · `Approve pairing` u:7133 |
| CAP-72 | Deny connector pairing | D81 | `XXDD` | `XXDD` | `POST /m4/connector-pairings/deny` h:141 · `Deny pairing` u:7133 |
| CAP-73 | Start session | D70 | `XXDD` | `XXDD` | `POST /m4/sessions/start` h:141 · `Start thread` u:6889 |
| CAP-74 | Send to session | D71 | `XXDD` | `XXDD` | `POST /m4/sessions/send` h:141 · `Send message` u:6862 |
| CAP-75 | Interrupt session | D72 | `XXDD` | `XXDD` | `POST /m4/sessions/interrupt` h:141 · `Interrupt` u:6858, u:6873 |
| CAP-76 | Stop session | D73 | `XXDD` | `XXDD` | `POST /m4/sessions/stop` h:141 · `Stop` u:6858, u:6873 |
| CAP-77 | Settle session | D74 | `XXDD` | `XXDD` | `POST /m4/sessions/lifecycle action=settle` h:141 · `Settle` u:6858, u:6873 |
| CAP-78 | Unsettle session | D74 | `XXDD` | `XXDD` | `POST /m4/sessions/lifecycle action=unsettle` h:141 · `Unsettle` u:6858, u:6873 |
| CAP-79 | Archive session | D74 | `XXDD` | `XXDD` | `POST /m4/sessions/lifecycle action=archive` h:141 · `Archive` u:6859, u:6873 |
| CAP-80 | Unarchive session | D74 | `XXD–` | `XXD–` | `POST /m4/sessions/lifecycle action=unarchive` h:141 |

## Evidence references

For public projects, the source commit in each inventory heading resolves its path-and-line anchors. Supplemental public links point to the exact source, lane-audit revision or CI run discussed. AWB’s final lane comparison is an internal audit record. Public dispatcher and reference links above are sufficient to reconstruct its CLI inventory.

Hayek and Perrow source and lane records have restricted access. Reviewers with access can resolve the cited source paths at the specified pins. Hayek’s final lane checkpoint and Duhem’s exact owner-bundle audit establish the scope comparison and bundle observation. Perrow’s pinned lane audit is `docs/interface-parity-audit.md`, with product anchors in `bridge.html` and `pilot-plan.md:3–28`. The public rubric supplies the definitions used by both comparisons. [Shared parity rubric](https://github.com/onsager-ai/onsager/blob/2c39f23998f2791613e839f8808faf8efacdda67/docs/interface-parity.md)
