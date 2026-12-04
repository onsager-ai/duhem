# Distributed runs

Each CI machine runs the same `duhem run` with its own environment. Duhem
partitions selected criteria and native runs locally; CI still starts the
machines and gates their results. Each machine must have its own mutable test
environment. Completed run trees can be sent automatically to a Duhem server;
the server computes coverage and serves an aggregated view.

## Send shards to a server

Start an explicitly writable server (the default remains read-only):

```sh
duhem server --db collected.db --ingest --ingest-token "$DUHEM_SERVER_TOKEN"
```

On every machine, set the server base URL and token:

```sh
export DUHEM_SERVER_URL=https://verification.example
export DUHEM_SERVER_TOKEN='<the server ingest token>'
duhem run verifications/sharding-example --shard 1/2 --run-id example-invocation
# The other machine uses --shard 2/2 with the same --run-id.
```

For a local server use `http://127.0.0.1:7878`. Duhem posts to `/api/ingest`
under that base URL. Listening on a remote interface requires `--host` plus a nonempty `--ingest-token`; terminate TLS in
front of a remotely exposed server. No token is required for explicitly enabled
loopback ingest. Each machine uploads parents and descendants after execution;
ordinary unsharded runs upload too. No manual `ship` CI step is needed. Failed
uploads warn once and retain the verdict, exit code and local evidence. Use
`duhem ship <run-id> --db <local.db>` to resend a stored tree; identical content
is a no-op. Requests have a 10-second timeout and one attempt; the automatic tree
send is limited to 30 seconds.

The runs list, detail and failure endpoints expose replay-validated shard trees.
The logical parent's verdict is computed at read time, never stored. Until all
`n` distinct shard indexes arrive, the parent is `pending` with no verdict.
Logical parents have no heartbeat and are never classified as orphaned.

After 30 minutes since the last distinct shard's server receipt, missing work
becomes `inconclusive:missing_observation`. Configure this read-time grace with
`duhem server --shard-timeout 1800` (seconds; zero expires immediately).
There is no background job or CI close signal. A late shard can complete the
coverage and resolve the verdict on the next read; identical resends never reset
the window. Old receipts without server timestamps use the recorded shard start.

With all shards present, the server aggregates recorded leaf verdicts and
required native gates just as for an ordinary run tree. Covered units are the
union of shard partitions. The run page lists each shard's index, verdict,
duration, detection source and unit count, with links to its evidence. Missing
shards list their planned units, reconstructed from `expected_partition` and the
deterministic round-robin assignment. Totals and layers include all shards.
The failure envelope traverses their checks and native runs and adds
`missing_shards: [{index, units}]` after expiry, omitted when empty or pending.

Ingest rejects a different manifest digest or `n` under one logical parent with
HTTP 409 and a specific message. A different content hash for an already stored
shard index is also 409, even if its run ID differs. An identical resend remains
a no-op. A GitHub Actions retry has a new `GITHUB_RUN_ATTEMPT`, so it gets a new
logical parent rather than conflicting with the previous attempt. See the
[bundle contract](run-bundle-contract.md) and the
[worked ingest definition](../verifications/bundle-ingest-example/duhem.yml).

## Detection and overrides

`--shard k/n` overrides `DUHEM_SHARD`, which overrides native CI detection.
Indexes in flags and `DUHEM_SHARD` are **one-based**, like Playwright.
`--run-id` overrides `DUHEM_RUN_ID`, which overrides the shared CI identity.
A flag or generic shard value can use the detected CI identity. Outside CI,
provide a shared identity explicitly. Invalid shard values fail before execution.
Without shard information, ordinary run behavior and JSON remain unchanged.

| Source | Index / total | Native index | Shared identity components |
| --- | --- | --- | --- |
| [GitLab](https://docs.gitlab.com/ci/variables/predefined_variables/) | `CI_NODE_INDEX` / `CI_NODE_TOTAL` | one-based | `CI_PIPELINE_ID`, `CI_JOB_NAME` without its trailing ` k/n` |
| [Buildkite](https://buildkite.com/docs/pipelines/configure/environment-variables) | `BUILDKITE_PARALLEL_JOB` / `BUILDKITE_PARALLEL_JOB_COUNT` | zero-based | `BUILDKITE_BUILD_ID`, `BUILDKITE_STEP_ID` |
| [CircleCI](https://circleci.com/docs/reference/variables/) | `CIRCLE_NODE_INDEX` / `CIRCLE_NODE_TOTAL` | zero-based | `CIRCLE_WORKFLOW_ID`, `CIRCLE_JOB` |
| [GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#strategy-context) | Map `strategy.job-index + 1` and `strategy.job-total` to `DUHEM_SHARD` | context index is zero-based | `GITHUB_RUN_ID`, `GITHUB_RUN_ATTEMPT`, `GITHUB_JOB` |

GitHub Actions has no native shard-index environment variable. Its
[default variables](https://docs.github.com/en/actions/reference/variables-reference)
provide the shared identity only when sharding was selected. GitLab's total
alone does not enable sharding: it is also set for nonparallel jobs.
See [GitLab parallel jobs](https://docs.gitlab.com/ci/yaml/#parallel) for the
`job 1/N` naming convention and the [Playwright GitLab example](https://playwright.dev/docs/ci#gitlab-ci)
that passes `CI_NODE_INDEX` directly to its one-based `--shard` flag.
Use a new shared identity for each logical invocation; if a provider's retry
keeps these components unchanged, include your attempt identifier explicitly.

## Find runs by CI context

Runs record optional branch, PR and CI URL fields from GitHub Actions, GitLab
and Buildkite. `DUHEM_BRANCH`, `DUHEM_PR` and `DUHEM_CI_URL` override detection.
GitHub uses the PR source branch (`GITHUB_HEAD_REF`) or `GITHUB_REF_NAME`, the
number in `GITHUB_REF=refs/pull/<n>/merge`, and the Actions run URL. GitLab uses
`CI_COMMIT_REF_NAME`, `CI_MERGE_REQUEST_IID` and `CI_JOB_URL`; Buildkite uses
`BUILDKITE_BRANCH`, `BUILDKITE_PULL_REQUEST` (except `false`) and
`BUILDKITE_BUILD_URL`. Local runs have no CI context unless explicitly overridden.

The run header and runs list show branch, PR and a CI link. Use the list's
Repository, Branch and PR inputs to find a pipeline. The API accepts exact,
combined filters on top-level runs, preserving their descendants:

```text
GET /api/runs?repo=github.com%2Facme%2Fapp&branch=feature%2Flogin&pr=42
```

`repo` matches the recorded `target_repo`. Old runs without CI context remain
visible in the unfiltered list.

Both `/api/runs` and `/api/runs.json` return a JSON array of up to 50 top-level
runs by default. Set `limit` to any integer from 1 through 100. Rows are ordered
by start time, then run ID, both descending. Each selected root includes its
recorded descendants. When more roots match, the response includes a
`Link` header with `rel="next"`. Follow that URL as returned to retain the
filters and continue from the opaque `cursor`. A response with no next link
ends the traversal. Invalid limits and malformed cursors return HTTP 400.
Newer runs recorded during traversal appear on a fresh first page.
The Runs view also accepts `verification` by name, comma-separated `verdict`
and `status` values, and inclusive `from` and `to` UTC dates
(`YYYY-MM-DD`). These filters select a root when any run in its tree matches
all of them.

The Runs view applies filters across recorded history. Overview counts include
all visible recorded runs, including descendants, while the recent list and
trend show a bounded slice. Static dashboard exports include a full local
`api/runs.json` snapshot and precomputed overview data.

The GitHub Actions workflow **Public runs API** checks the hosted first page
every three hours and supports manual dispatch. It makes ten sequential
requests, checks each response against the page contract, and fails on any
request error or a p90 full-response time of one second or more.

Each list row and `GET /api/runs/:id` also carry `run_number`: the run's
1-based position among that store's runs of the same verification, ordered by
start time and then run ID. The dashboard shows it as `#N`. It is a display aid
that depends on what the store holds; use `run_id` to identify a run.

## CI recipes

CI's own shard job statuses are the merge gate: a failed or missing shard fails
the pipeline. A Duhem server's combined view is informational and does not
replace that gate. Set `DUHEM_SERVER_URL` (the base URL, a repository variable) and
`DUHEM_SERVER_TOKEN` (a repository secret) when you want runs sent to a shared
server; omit both when you do not. Deprecated `DUHEM_HUB_URL` still takes a full
ingest URL, and `DUHEM_HUB_TOKEN` remains its token alias.

After the upload, `duhem run` prints the server run link and delivery outcome
on stderr, including with `--reporter json`:

```text
server: https://verification.example/#/run/<run-id> (sent)
```

Every shard links to the same combined logical parent. An unsharded run links
to itself; a manifest links to its parent run. Failed uploads still print the
link with `(upload failed: <reason>)`; the link may have no evidence until a
successful resend. With no server configured, no server link or job summary is
written. For legacy `DUHEM_HUB_URL`, a dashboard link is available only when the
URL ends in `/api/ingest`.

### GitHub Actions

`DUHEM_SHARD` uses Duhem's one-based `k/n` form. The same `DUHEM_RUN_ID`
is shared by both jobs and changes on each run attempt.
When a server is configured, Duhem also appends the verification name, verdict,
check counts, native run/test counts when present, shard (`k/n`) and server link
to `GITHUB_STEP_SUMMARY`. Each job reports its own verdict and counts; the link
opens the combined run. Existing summary content is preserved, and a summary
write failure only warns.

```yaml
jobs:
  verify:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        shard: [1, 2]
    env:
      DUHEM_SHARD: ${{ matrix.shard }}/2
      DUHEM_RUN_ID: ${{ github.run_id }}-${{ github.run_attempt }}
      DUHEM_SERVER_URL: ${{ vars.DUHEM_SERVER_URL }}
      DUHEM_SERVER_TOKEN: ${{ secrets.DUHEM_SERVER_TOKEN }}
    steps:
      - uses: actions/checkout@v4
      - name: Run verification
        run: duhem run .duhem/duhem.yml
```

For a packaged CLI, install it before the run step; for a source checkout,
build it and invoke the resulting binary.

### GitLab CI

GitLab supplies one-based `CI_NODE_INDEX` and `CI_NODE_TOTAL`, plus a shared
pipeline and parallel job identity; Duhem detects these directly.

```yaml
verify:
  parallel: 2
  script:
    - duhem run .duhem/duhem.yml
```

### Buildkite

Buildkite supplies zero-based `BUILDKITE_PARALLEL_JOB` and the total
`BUILDKITE_PARALLEL_JOB_COUNT`, plus a shared build and step identity. Duhem
converts the index to one-based form.

```yaml
steps:
  - label: ":duhem: Verify"
    parallelism: 2
    command: duhem run .duhem/duhem.yml
```

### CircleCI

CircleCI supplies zero-based `CIRCLE_NODE_INDEX` and `CIRCLE_NODE_TOTAL`, plus
a shared workflow and job identity. Duhem converts the index to one-based form.

```yaml
version: 2.1
jobs:
  verify:
    docker:
      - image: cimg/base:stable
    parallelism: 2
    steps:
      - checkout
      - run: duhem run .duhem/duhem.yml
workflows:
  verify:
    jobs: [verify]
```

## Partition and lifecycle

Selection (`--filter` and directory selection) happens before partitioning.
Each selected `(leaf, criterion)` is one indivisible unit, even if its filter
selects only some checks. Root-manifest and leaf-level native runs are units too.
Unit IDs are JSON-encoded triples `[kind, relative-leaf-path, authored-id]`;
`$manifest` identifies suite-native runs and `$leaf` a single-leaf invocation.
Duhem sorts these IDs lexically and assigns position `i` to shard
`(i mod n) + 1`. Round-robin keeps unit counts within one; it does not estimate
duration. The same definitions, selection and `n` produce disjoint partitions
covering the selection, without coordination or machine-dependent hashes.

A shard runs only the leaves it needs. Provisioning, leaf setup, teardown and
cleanup run on each shard that owns a unit in that leaf. Checks of one criterion
never cross machines. A shard with no assigned units succeeds when the overall
selection is nonempty; an empty user selection retains its inconclusive verdict.
`--dry-run` shows the narrowed plan without opening the evidence store.

## Evidence and identity

`--run-id` is allowed on manifests when sharding. Its value names the logical
parent, rather than pinning a shard's own record. Duhem hashes this shared
identity with a versioned namespace into a valid ULID; each shard gets a fresh
ULID. A local unjudged logical-parent row satisfies SQLite's parent foreign key.
It is intentionally left unfinished, because one machine cannot judge all
shards. Manifest leaf records remain children of their shard's suite record.

Shard JSON summaries add these optional fields, also persisted in the
`claim_scope_declared` evidence event:

```json
{
  "origin": "shard",
  "parent_run_id": "<logical-parent-ULID>",
  "shard": {"index": 1, "total": 2, "source": "flag"},
  "manifest_digest": "<SHA-256>",
  "expected_partition": {
    "units": ["[\"criterion\",\"feature/duhem.yml\",\"AC-1\"]"],
    "total_units": 8
  }
}
```

The digest covers the parsed manifest and loaded leaf definitions before
selection and input resolution, including composed definitions. It excludes
absolute source paths and resolved runtime inputs. The expected partition lists
this shard's unit IDs, the total selected unit count, and other selected units
in `excluded: [{unit, reason: "shard"}]` (including native units). Check exclusions carry
`reason: shard`; user-filter exclusions retain `reason: check_filter`. Native
exclusions remain available in `excluded_native_runs`. Ordinary summaries omit
all distributed fields. On manifest leaves the plan describes their enclosing
shard; the actual store lineage still points to the local suite record.

The [worked definition](../verifications/sharding-example/duhem.yml) can be run
on two machines with the same identity:

```sh
duhem run verifications/sharding-example --shard 1/2 --run-id example-invocation --reporter json
duhem run verifications/sharding-example --shard 2/2 --run-id example-invocation --reporter json
```
