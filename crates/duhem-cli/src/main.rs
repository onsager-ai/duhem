//! `duhem` — the command-line entry point.
//!
//! Phase-0 skeleton. The free CLI binary (`docs/duhem-spec.md` §13)
//! offers `init`, `validate`, `resolve`, `run`, `export`, and `server`.
//! `init` (issue #48) scaffolds a runnable Verification Definition
//! skeleton; the `run` subcommand carries the authoring-ergonomics
//! surface (`--filter`, `--db`, `--reporter`) per the spec on issue
//! #23 (+ #189 for the store). None of the `run` flags are
//! correctness gates — they make iteration on Verification
//! Definitions practical. The headed-browser debug toggle is the
//! `DUHEM_HEADED` env var (spec #151), not a flag.

mod browser_cmd;
mod ci_link;
mod contract_check;
mod coverage_cmd;
mod dashboard;
mod describe_cmd;
mod env_file;
mod export_cmd;
mod filter;
mod hook_chain;
mod init;
mod init_native;
mod inputs;
mod live_link;
mod live_progress;
mod mcp_cmd;
mod profile;
mod reporter;
mod reporter_config;
mod resolve;
mod resolve_cmd;
mod resolve_provenance;
mod run_cmd;
mod run_dry;
mod run_lineage;
mod run_scope;
mod shard;
mod shard_plan;
mod validate_cmd;

use std::path::PathBuf;
use std::process::ExitCode;

use clap::{Parser, Subcommand};

use crate::reporter_config::PluginRegistry;

/// Duhem — holistic verification for AI-delivered software.
#[derive(Debug, Parser)]
#[command(name = "duhem", version = VERSION_STRING.as_str(), about, long_about = None)]
struct Cli {
    #[command(subcommand)]
    cmd: Option<Cmd>,
}

/// `--version` output. Bakes the Verification Definition schema version
/// in alongside the CLI version so authors can see at a glance which
/// schema `duhem validate` / `duhem run` will parse against.
static VERSION_STRING: std::sync::LazyLock<String> = std::sync::LazyLock::new(|| {
    format!(
        "{} (schema v{})",
        duhem_evidence::BUILD_VERSION,
        duhem_schema::schema_version!()
    )
});

#[derive(Debug, Subcommand)]
enum Cmd {
    /// Scaffold a runnable Verification Definition skeleton.
    ///
    /// Produces a minimal, schema-valid Verification Definition the
    /// author can mutate toward their real workload. Deterministic
    /// and offline — AI-assisted generation is the Phase 1
    /// `duhem author` command (spec `docs/duhem-spec.md` §14), not
    /// this one. Spec on issue #48.
    Init {
        /// Target directory. Defaults to `./verifications/<name>/`
        /// when omitted.
        path: Option<PathBuf>,
        /// File-organization pattern from `docs/duhem-spec.md` §10.4.
        /// `A` (default) emits a single-file VD; `B` co-locates the
        /// VD under a sibling root manifest (stub until the manifest
        /// loader spec lands).
        #[arg(long = "pattern", value_name = "A|B", default_value = "A")]
        pattern: String,
        /// Action family for the scaffolded first check. `api`
        /// (default) is browser-free — `duhem run` needs only a
        /// network connection. `ui` scaffolds a browser-driven
        /// `ui/*` check (needs a one-time `duhem browser install`).
        #[arg(long = "kind", value_name = "api|ui", default_value = "api")]
        kind: String,
        /// Verification slug, e.g. `dashboard-create-project`. Used
        /// for the default target dir and the `verification:` field
        /// in the generated YAML. Required on non-TTY stdin; prompted
        /// otherwise.
        #[arg(long = "name", value_name = "SLUG")]
        name: Option<String>,
        /// Overwrite a non-empty target. Without this, init exits 2
        /// and names the conflicting paths.
        #[arg(long = "force", default_value_t = false)]
        force: bool,
    },
    /// List the built-in action catalog (`uses` + one-line summary).
    Actions,
    /// Report definitions with no recorded run in a supplied evidence store.
    /// Reports only what that store contains; never infers gate coverage.
    Coverage(coverage_cmd::CoverageArgs),
    /// Print one action's contract: its `with:` fields and `outputs`.
    ///
    /// Version-exact ground truth for authoring a check — e.g.
    /// `duhem describe ui/assert-element` shows it produces `satisfied`.
    Describe {
        /// The action's `uses` string, e.g. `ui/assert-element`.
        uses: String,
    },
    /// Run an MCP (Model Context Protocol) server over stdio, exposing the
    /// action catalog, `describe`, and `validate` as tools — so a bare-chat
    /// agent can author + validate a VD with no repo checkout. (#251)
    Mcp,
    /// Parse and structurally validate a Verification Definition, or a
    /// manifest and every leaf it expands to.
    ///
    /// Routes through the same `discover` + `load` pipeline as `run`
    /// (issue #150): a leaf file validates the leaf; a manifest file —
    /// or a directory resolving to one — validates the manifest
    /// structurally and each resolved leaf. Omit the path to
    /// auto-discover a manifest from the cwd and its ancestors, like
    /// `duhem run` (issue #69).
    Validate {
        /// Path to a `.yml` Verification Definition, or a directory /
        /// manifest. Omit to auto-discover a manifest from the current
        /// directory and its ancestors.
        path: Option<PathBuf>,
    },
    /// Print the composed document without executing it.
    ///
    /// Resolves manifest includes, profiles, inherited inputs,
    /// input precedence, static references, and default timeouts.
    /// This command never launches a browser, runs provisioning hooks,
    /// writes evidence, or performs network I/O.
    Resolve {
        /// Path to a Verification Definition, directory, or manifest.
        /// Omit to auto-discover a manifest from the current directory.
        path: Option<PathBuf>,
        /// Select a named profile from the manifest's `profiles:` block.
        #[arg(long = "profile", value_name = "NAME")]
        profile: Option<String>,
        /// Inputs, repeatable and last-wins: `KEY=VALUE` or `@FILE`.
        #[arg(long = "inputs", value_name = "KEY=VALUE|@FILE")]
        inputs: Vec<String>,
        /// Output encoding. JSON is the stable machine-readable form.
        #[arg(long = "format", value_name = "yaml|json", default_value = "yaml")]
        format: resolve_cmd::ResolveFormat,
        /// Include per-value source, precedence rung, and overrides.
        #[arg(long = "provenance", default_value_t = false)]
        provenance: bool,
    },
    /// Execute a Verification Definition end-to-end.
    ///
    /// `--filter`, `--db`, `--reporter` are authoring-ergonomics
    /// flags (specs #23 / #189); none change the verdict on a
    /// non-filtered run.
    Run {
        /// Path to a `.yml` Verification Definition, or a directory.
        /// A directory discovers the nearest manifest at or above it
        /// and runs only that manifest's entries beneath the directory.
        /// Omit entirely to discover from the current directory and run
        /// the whole manifest (issues #69 and #464).
        path: Option<PathBuf>,
        /// Explicit manifest path. Bypasses discovery (no directory
        /// probe, no ancestor walk) and uses the path as-is — the
        /// escape hatch for an out-of-tree manifest like `ops/duhem.yml`.
        /// Mutually exclusive with the positional `path`.
        #[arg(
            short = 'f',
            long = "file",
            value_name = "PATH",
            conflicts_with = "path"
        )]
        file: Option<PathBuf>,
        /// Load environment values from this file instead of discovering
        /// `.env`. Existing process variables always win.
        #[arg(long = "env-file", value_name = "PATH", conflicts_with = "no_env_file")]
        env_file: Option<PathBuf>,
        /// Do not discover or load a `.env` file.
        #[arg(long = "no-env-file", default_value_t = false)]
        no_env_file: bool,
        /// Inputs, repeatable and mixable: `KEY=VALUE` for a single
        /// input, or `@FILE` to load a YAML/JSON mapping (`.yml` /
        /// `.yaml` / `.json`). Tokens are applied left-to-right and the
        /// last mention of a key wins, e.g. `--inputs @base.yml
        /// --inputs k=v --inputs @override.yml`. `@` only loads a file
        /// as a bare leading token; `key=@literal` keeps `@literal` as a
        /// literal value (spec #151).
        #[arg(long = "inputs", value_name = "KEY=VALUE|@FILE")]
        inputs: Vec<String>,
        /// Limit the run to a subset of `(criterion, check)` pairs.
        ///
        /// Grammar: `AC-1` (every check under `AC-1`),
        /// `AC-1::AC-1.2` (one pair), `AC-*::AC-*.1` (globbed), or
        /// `native:<id>` for native runs. Repeat the flag to OR patterns.
        /// Excluded criteria aggregate to `inconclusive:empty_aggregation`,
        /// so a filtered run that excludes a whole criterion never has a
        /// top-level `pass`, even if every selected check passes. For CI
        /// gating, use `--reporter json` and require a nonzero
        /// `claim_scope.checks.selected`, all selected checks recorded
        /// (`claim_scope.checks.executed` and `totals.total` equal selected),
        /// and `totals.passed == totals.total` with no failed or inconclusive
        /// checks.
        /// When filters are present, native runs require a matching native filter;
        /// all other native runs are excluded from execution and the gate.
        #[arg(long = "filter", value_name = "PATTERN")]
        filter: Vec<String>,
        /// Evidence store (SQLite DB) the run is recorded into.
        /// A nested run always inherits its parent's store, even when
        /// `--db` is supplied. Otherwise this path wins over the project
        /// default under the duhem state dir (`DUHEM_HOME` honored).
        /// Created and migrated if missing.
        #[arg(long = "db", value_name = "PATH")]
        db: Option<PathBuf>,
        /// Shared logical identity when sharding (also allowed on manifests).
        /// Otherwise pin a single-leaf run's ID instead of minting a ULID.
        #[arg(long = "run-id", value_name = "ID")]
        run_id: Option<String>,
        /// Run shard k/n (one-based); overrides DUHEM_SHARD and native CI detection.
        #[arg(long, value_name = "k/n")]
        shard: Option<String>,
        /// Stdout formatting for the post-run summary. Built-in
        /// names: `default` (verdict line), `quiet` (exit code
        /// only), `json` (`RunSummary` v2 for a leaf, or `RunSetSummary`
        /// v1 with per-leaf `RunSummary` v2 objects in `runs[]` for a
        /// manifest). The target's `criteria:` or `verifications:` key
        /// selects the shape, regardless of filename. Other names are
        /// resolved against `.duhem.toml` (repo) + `~/.duhem/config.toml`
        /// (user) per the reporter-plugin spec on issue #34. Built-ins
        /// always win over a same-named plugin entry.
        #[arg(long = "reporter", value_name = "NAME", default_value = "default")]
        reporter: String,
        /// Select a named profile from the manifest's
        /// `profiles:` block (spec #68). The selected profile's
        /// keys feed input resolution (below `--inputs`, above the VD
        /// `default:`) and its
        /// string-valued keys are reachable via `$env.<key>`. When the
        /// manifest declares exactly one profile it auto-selects;
        /// with two or more, this flag is required. Inert on a
        /// single-leaf run (no manifest).
        #[arg(long = "profile", value_name = "NAME")]
        profile: Option<String>,
        /// Parse + validate the definition, resolve the filter, print
        /// the `(criterion::check)` pairs that *would* run, and exit
        /// 0 without launching the browser or writing evidence. Use
        /// when authoring a Verification Definition to confirm a
        /// `--filter` resolves to the pairs you expect (spec on #33).
        #[arg(long = "dry-run", default_value_t = false)]
        dry_run: bool,
        /// Skip non-verdict score steps.
        #[arg(long)]
        no_scores: bool,
        /// Skip `provision.up:` and readiness probing. Use when the
        /// operator brought the SUT up out-of-band. Teardown still
        /// runs unless `--keep-env` is also passed. Has no effect on
        /// VDs without a `provision:` block. Spec on issue #50.
        #[arg(long = "no-env-up", default_value_t = false)]
        no_env_up: bool,
        /// Skip leaf `teardown:` and `provision.down:`, leaving the
        /// world as the run left it for triage. Spec on issues #50
        /// and #409.
        #[arg(long = "keep-env", default_value_t = false)]
        keep_env: bool,
        /// Browser evidence retention for ui checks: every executed
        /// step temporarily records a post-step screenshot plus
        /// synchronized network/performance timing. `on-failure` (the
        /// default) retains the complete storyboard for non-passing
        /// checks; `always` retains it for every browser check; `off`
        /// retains none. Capture warnings never change the verdict.
        #[arg(
            long = "capture",
            value_name = "on-failure|always|off",
            default_value = "on-failure"
        )]
        capture: duhem_runtime::CapturePolicy,
        /// Force live progress on stderr (spec #299). Terminals show
        /// the active check, step, expectation, and timeout budget;
        /// piped/CI output stays append-only. Auto-detected by default:
        /// on when stderr is a terminal, off when piped/CI. stdout is
        /// never touched — reporters stay machine-stable.
        #[arg(long = "live", default_value_t = false, conflicts_with = "no_live")]
        live: bool,
        /// Suppress live progress even on a TTY (spec #299).
        #[arg(long = "no-live", default_value_t = false)]
        no_live: bool,
        /// Open the server's live run page in a browser (spec
        /// #305), once per invocation. Needs a resolvable server —
        /// a serving `duhem server` on this store, or
        /// DUHEM_SERVER_URL; without one it warns and the run
        /// proceeds. DUHEM_OPENER overrides the platform opener.
        #[arg(long = "watch", default_value_t = false)]
        watch: bool,
        /// Also record a screencast video of each ui check (spec #215),
        /// kept under the same `--capture` policy as the screenshot/DOM.
        /// Opt-in and off by default: video blobs are large and ship to
        /// the hosted hub. Lands as a `capture/video` artifact. Recording
        /// must be enabled up front, so with `--capture on-failure` every
        /// ui check is recorded but only failing checks keep the file.
        #[arg(long = "capture-video", default_value_t = false)]
        capture_video: bool,
        /// Override the manifest's headless browser viewport for this
        /// run, in CSS pixels (for example `1440x900`). Headed runs
        /// always follow the real window.
        #[arg(long = "viewport", value_name = "WIDTHxHEIGHT")]
        viewport: Option<duhem_schema::Viewport>,
        /// Browser engine for UI checks (chromium or webkit). WebKit requires headless mode.
        #[arg(long, default_value = "chromium")]
        browser_engine: duhem_actions::browser::BrowserEngine,
        /// Exact Playwright device name, such as "iPhone 13". Requires headless mode.
        #[arg(long)]
        browser_device: Option<String>,
    },
    /// Run the Duhem server to browse and collect run evidence.
    ///
    /// Shells out to the separate `duhem-dashboard` binary (specs
    /// #53 / #87); `dashboard.rs` owns binary resolution and the
    /// serve/export surface.
    #[command(alias = "dashboard")]
    Server(dashboard::DashboardOpts),
    /// Provision the Playwright sidecar + Chromium for `ui/*` checks.
    ///
    /// `duhem browser install` installs the embedded sidecar's npm
    /// dependencies and the Chromium binary (spec #241). A distributed
    /// `duhem` carries the sidecar source but not `node_modules`/Chromium,
    /// so this is the one-time setup before `ui/*` checks can run.
    Browser(browser_cmd::BrowserOpts),
    /// Export one run from the store as a self-contained bundle
    /// (run header + wire-format event stream + artifacts) — the
    /// portability path (#189).
    Export {
        /// Run id (ULID) to export.
        run_id: String,
        /// Evidence store to read from. Defaults to the working
        /// copy's project store.
        #[arg(long = "db", value_name = "PATH")]
        db: Option<PathBuf>,
        /// Output directory (created if missing). Defaults to
        /// `duhem-export-<run-id>/`.
        #[arg(long = "out", value_name = "DIR")]
        out: Option<PathBuf>,
    },
    /// Ship one run's bundle to the server ingest endpoint (#194) —
    /// replication keyed by content hash, not dual-truth. No-op
    /// success with `--if-configured` when no server is set.
    Ship {
        /// Run id (ULID) to ship.
        run_id: String,
        /// Evidence store to read from. Defaults to the working
        /// copy's project store.
        #[arg(long = "db", value_name = "PATH")]
        db: Option<PathBuf>,
        /// Explicit ingest URL. Defaults to $DUHEM_SERVER_URL + /api/ingest
        /// (or the deprecated full-URL $DUHEM_HUB_URL); the bearer
        /// token comes from $DUHEM_SERVER_TOKEN.
        #[arg(long = "server-url", alias = "hub-url", value_name = "URL")]
        server_url: Option<String>,
        /// Exit 0 (skip) instead of erroring when no server URL is
        /// configured — the CI ship step runs unconditionally.
        #[arg(long = "if-configured", default_value_t = false)]
        if_configured: bool,
    },
}

fn main() -> ExitCode {
    let cli = Cli::parse();
    match cli.cmd {
        None => ExitCode::SUCCESS,
        Some(Cmd::Init {
            path,
            pattern,
            kind,
            name,
            force,
        }) => init::run_init(path, &pattern, &kind, name, force),
        Some(Cmd::Actions) => describe_cmd::run_actions(),
        Some(Cmd::Coverage(args)) => {
            let rt = tokio::runtime::Builder::new_multi_thread()
                .enable_all()
                .build()
                .expect("tokio runtime");
            rt.block_on(coverage_cmd::run(&args))
        }
        Some(Cmd::Describe { uses }) => describe_cmd::run_describe(&uses),
        Some(Cmd::Mcp) => mcp_cmd::run(),
        Some(Cmd::Validate { path }) => match validate_cmd::run_validate(path.as_deref()) {
            Ok(msg) => {
                println!("{msg}");
                ExitCode::SUCCESS
            }
            Err(msg) => {
                eprintln!("{msg}");
                ExitCode::FAILURE
            }
        },
        Some(Cmd::Resolve {
            path,
            profile,
            inputs,
            format,
            provenance,
        }) => resolve_cmd::run(resolve_cmd::ResolveArgs {
            path,
            profile,
            inputs,
            format,
            provenance,
        }),
        Some(Cmd::Server(opts)) => dashboard::run(&opts.into()),
        Some(Cmd::Browser(opts)) => {
            let rt = tokio::runtime::Builder::new_multi_thread()
                .enable_all()
                .build()
                .expect("tokio runtime");
            rt.block_on(browser_cmd::run(&opts))
        }
        Some(Cmd::Export { run_id, db, out }) => {
            let rt = tokio::runtime::Builder::new_multi_thread()
                .enable_all()
                .build()
                .expect("tokio runtime");
            rt.block_on(export_cmd::run_export(
                &run_id,
                db.as_deref(),
                out.as_deref(),
            ))
        }
        Some(Cmd::Ship {
            run_id,
            db,
            server_url,
            if_configured,
        }) => {
            let rt = tokio::runtime::Builder::new_multi_thread()
                .enable_all()
                .build()
                .expect("tokio runtime");
            rt.block_on(export_cmd::run_ship(
                &run_id,
                db.as_deref(),
                server_url.as_deref(),
                if_configured,
            ))
        }
        Some(Cmd::Run {
            path,
            file,
            env_file,
            no_env_file,
            inputs,
            filter,
            db,
            run_id,
            shard,
            reporter,
            profile,
            dry_run,
            no_scores,
            no_env_up,
            keep_env,
            live,
            no_live,
            watch,
            capture,
            capture_video,
            viewport,
            browser_engine,
            browser_device,
        }) => {
            if let Err(e) = env_file::source_for_run(
                path.as_deref(),
                file.as_deref(),
                env_file.as_deref(),
                no_env_file,
            ) {
                eprintln!("{e}");
                return ExitCode::FAILURE;
            }
            // Resolve the reporter name BEFORE we boot the tokio
            // runtime / browser: a typoed `--reporter` should exit 2
            // with `unknown reporter:` on stderr without any work
            // happening first.
            //
            // Try built-ins first so a malformed `.duhem.toml` or
            // `~/.duhem/config.toml` doesn't break `--reporter
            // default`/`quiet`/`json` — the documented resolution
            // order has built-ins winning before any config is read.
            let resolved_reporter = match reporter::resolve_built_in(&reporter) {
                Some(r) => r,
                None => {
                    let registry = match PluginRegistry::load() {
                        Ok(r) => r,
                        Err(e) => {
                            eprintln!("{e}");
                            return ExitCode::FAILURE;
                        }
                    };
                    match reporter::resolve_plugin(&reporter, &registry) {
                        Ok(r) => r,
                        Err(e) => {
                            eprintln!("{e}");
                            // Spec on #34 Test § "unknown name yields exit 2".
                            return ExitCode::from(2);
                        }
                    }
                }
            };
            let rt = tokio::runtime::Builder::new_multi_thread()
                .enable_all()
                .build()
                .expect("tokio runtime");
            rt.block_on(run_cmd::run_command(run_cmd::RunArgs {
                path,
                file,
                inputs,
                filter,
                db,
                run_id,
                shard,
                reporter: resolved_reporter,
                profile,
                dry_run,
                no_scores,
                no_env_up,
                keep_env,
                // Tri-state: forced on / forced off / auto (TTY).
                live: match (live, no_live) {
                    (true, _) => Some(true),
                    (_, true) => Some(false),
                    _ => None,
                },
                watch,
                capture,
                capture_video,
                viewport,
                browser_engine,
                browser_device,
            }))
        }
    }
}

#[cfg(test)]
mod leaf_name_tests {
    use crate::run_cmd::leaf_name;
    use std::path::PathBuf;

    #[test]
    fn duhem_yml_uses_parent_dir_name() {
        // Pattern B layout: every leaf is `duhem.yml` and the dir
        // around it carries the feature identifier.
        assert_eq!(leaf_name(&PathBuf::from("leaf-a/duhem.yml")), "leaf-a");
        assert_eq!(
            leaf_name(&PathBuf::from("verifications/login/duhem.yml")),
            "login"
        );
        assert_eq!(leaf_name(&PathBuf::from("duhem.yaml")), "duhem");
    }

    #[test]
    fn bare_yml_uses_file_stem() {
        // Pattern C with named files: sibling leaves share a parent
        // dir, so the file stem is the only thing that disambiguates
        // them. Returning the parent dir name would collide.
        assert_eq!(
            leaf_name(&PathBuf::from("verifications/login.yml")),
            "login"
        );
        assert_eq!(
            leaf_name(&PathBuf::from("verifications/create-workspace.yml")),
            "create-workspace"
        );
    }

    #[test]
    fn sibling_named_leaves_get_distinct_names() {
        // Direct regression check for the bug Copilot flagged on the
        // pre-fix heuristic: two sibling leaves under the same parent
        // dir must not collapse to the same evidence namespace.
        let a = leaf_name(&PathBuf::from("verifications/login.yml"));
        let b = leaf_name(&PathBuf::from("verifications/signup.yml"));
        assert_ne!(a, b);
    }

    #[test]
    fn no_parent_dir_falls_back_to_stem() {
        assert_eq!(leaf_name(&PathBuf::from("leaf.yml")), "leaf");
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::resolve::{resolve_inputs, resolve_inputs_with_env, secret_registry};
    use crate::run_cmd::parse_truthy;
    use clap::{CommandFactory, Parser};
    use duhem_schema::{InputDecl, VerificationDefinition};
    use std::collections::BTreeMap;

    /// Spec on #151: the headed-browser toggle moved from `--headed` to
    /// the `DUHEM_HEADED` env var. `--headed` is gone from the CLI
    /// surface (clap rejects it — see `run_flags.rs`); here we pin the
    /// truthiness rule `env_headed` reads, without mutating
    /// process-global env state.
    #[test]
    fn parse_truthy_accepts_1_and_true_case_insensitively() {
        for truthy in ["1", "true", "TRUE", "True", " true ", "tRuE"] {
            assert!(parse_truthy(truthy), "`{truthy}` should be truthy");
        }
        for falsy in ["", "0", "false", "no", "yes", "2", "on", "headed"] {
            assert!(!parse_truthy(falsy), "`{falsy}` should be falsy");
        }
    }

    #[test]
    fn slow_mo_accepts_milliseconds_and_rejects_semantic_values() {
        assert_eq!(crate::run_cmd::parse_slow_mo(" 250 ").unwrap(), 250);
        assert!(crate::run_cmd::parse_slow_mo("2s").is_err());
        assert!(crate::run_cmd::parse_slow_mo("-1").is_err());
    }

    #[test]
    fn viewport_flag_parses_and_beats_manifest_default() {
        let cli =
            Cli::try_parse_from(["duhem", "run", "v.yml", "--viewport", "1600x1000"]).unwrap();
        let Some(Cmd::Run { viewport, .. }) = cli.cmd else {
            panic!("expected run command");
        };
        let manifest: duhem_schema::RootManifest = serde_yml::from_str(
            "manifest_version: 1\ndefaults:\n  viewport: { width: 1024, height: 768 }\nverifications:\n  - path: v.yml\n",
        )
        .unwrap();
        assert_eq!(
            crate::run_cmd::resolve_viewport(viewport, manifest.defaults.as_ref()),
            Some(duhem_schema::Viewport {
                width: 1600,
                height: 1000
            })
        );
    }

    #[test]
    fn omitting_viewport_preserves_the_browser_default() {
        assert_eq!(crate::run_cmd::resolve_viewport(None, None), None);
    }

    #[test]
    fn engine_and_device_flags_parse_on_their_public_commands() {
        use duhem_actions::browser::BrowserEngine;

        let parsed = Cli::try_parse_from([
            "duhem",
            "run",
            "v.yml",
            "--browser-engine",
            "webkit",
            "--browser-device",
            "iPhone 13",
        ])
        .unwrap();
        let Some(Cmd::Run {
            browser_engine,
            browser_device,
            ..
        }) = parsed.cmd
        else {
            panic!("expected run command");
        };
        assert_eq!(browser_engine, BrowserEngine::Webkit);
        assert_eq!(browser_device.as_deref(), Some("iPhone 13"));
        assert!(
            Cli::try_parse_from(["duhem", "run", "v.yml", "--browser-engine", "firefox"]).is_err()
        );
        assert!(Cli::try_parse_from(["duhem", "browser", "install", "--engine", "webkit"]).is_ok());
    }

    #[test]
    fn env_file_flags_parse_and_conflict() {
        let parsed =
            Cli::try_parse_from(["duhem", "run", "v.yml", "--env-file", "ops.env"]).expect("parse");
        match parsed.cmd {
            Some(Cmd::Run {
                env_file,
                no_env_file,
                ..
            }) => {
                assert_eq!(env_file, Some(PathBuf::from("ops.env")));
                assert!(!no_env_file);
            }
            _ => panic!("expected Run"),
        }
        assert!(
            Cli::try_parse_from([
                "duhem",
                "run",
                "v.yml",
                "--env-file",
                "ops.env",
                "--no-env-file"
            ])
            .is_err()
        );
    }

    #[test]
    fn reporter_flag_parses_as_free_string_and_defaults_to_default() {
        // After the reporter-plugin spec (#34) the `--reporter` flag
        // is a free string: built-ins (`default`/`quiet`/`json`) are
        // matched at runtime against the config registry. clap-level
        // we only verify the name is captured.
        let default = Cli::try_parse_from(["duhem", "run", "v.yml"]).expect("parse");
        match default.cmd {
            Some(Cmd::Run { reporter, .. }) => assert_eq!(reporter, "default"),
            _ => panic!("expected Run"),
        }
        for name in ["default", "quiet", "json", "pretty", "junit"] {
            let parsed =
                Cli::try_parse_from(["duhem", "run", "v.yml", "--reporter", name]).expect("parse");
            match parsed.cmd {
                Some(Cmd::Run { reporter, .. }) => assert_eq!(reporter, name, "for `{name}`"),
                _ => panic!("expected Run"),
            }
        }
    }

    #[test]
    fn filter_flag_collects_repeated_values() {
        // Spec on #23: repeat `--filter` for OR. Verify the CLI surface
        // collects into the expected `Vec<String>` shape.
        let parsed = Cli::try_parse_from([
            "duhem",
            "run",
            "v.yml",
            "--filter",
            "AC-1",
            "--filter",
            "AC-2::AC-2.3",
        ])
        .expect("parse");
        match parsed.cmd {
            Some(Cmd::Run { filter, .. }) => {
                assert_eq!(filter, vec!["AC-1".to_string(), "AC-2::AC-2.3".to_string()]);
            }
            _ => panic!("expected Run"),
        }
    }

    fn decls(yaml: &str) -> BTreeMap<String, InputDecl> {
        let y = format!("verification: x\ninputs:\n{yaml}\ncriteria: []\n");
        VerificationDefinition::from_yaml_str(&y)
            .expect("parse")
            .inputs
    }

    fn raw(args: &[&str]) -> Vec<String> {
        args.iter().map(|s| s.to_string()).collect()
    }

    /// Build a merged `--inputs` map from `KEY=VALUE` / `@file` tokens,
    /// the same fold the CLI does (`inputs::merge_inputs`).
    fn merged(tokens: &[&str]) -> BTreeMap<String, inputs::InputValue> {
        inputs::merge_inputs(&raw(tokens)).expect("merge tokens")
    }

    /// A merged map of already-typed values, standing in for what an
    /// `--inputs @file` token contributes (each key an `InputValue::Typed`).
    fn typed(pairs: &[(&str, serde_json::Value)]) -> BTreeMap<String, inputs::InputValue> {
        pairs
            .iter()
            .map(|(k, v)| ((*k).to_string(), inputs::InputValue::Typed(v.clone())))
            .collect()
    }

    /// Test-only shorthand: resolve `KEY=VALUE` tokens with no `@file`,
    /// no profile, no inherited names. The `@file` / profile /
    /// inherited code paths are exercised separately below.
    fn resolve(
        cli: &[String],
        decls: &BTreeMap<String, InputDecl>,
    ) -> Result<BTreeMap<String, serde_json::Value>, String> {
        let empty = BTreeMap::new();
        let merged = inputs::merge_inputs(cli).expect("merge tokens");
        resolve_inputs(&merged, &empty, decls)
    }

    #[test]
    fn coerces_integer_input() {
        let d = decls("  count: { type: integer }");
        let out = resolve(&raw(&["count=3"]), &d).expect("ok");
        assert_eq!(out["count"], serde_json::json!(3));
    }

    #[test]
    fn integer_rejects_non_numeric() {
        let d = decls("  count: { type: integer }");
        let err = resolve(&raw(&["count=foo"]), &d).unwrap_err();
        assert!(err.contains("count"), "error names the input: {err}");
        assert!(
            err.contains("integer"),
            "error names the expected type: {err}"
        );
    }

    #[test]
    fn integer_rejects_fractional() {
        let d = decls("  count: { type: integer }");
        let err = resolve(&raw(&["count=1.5"]), &d).unwrap_err();
        assert!(err.contains("count"), "error names the input: {err}");
    }

    #[test]
    fn number_accepts_fractional_and_integer() {
        let d = decls("  threshold: { type: number }");
        let frac = resolve(&raw(&["threshold=0.85"]), &d).unwrap();
        assert_eq!(frac["threshold"], serde_json::json!(0.85));
        let whole = resolve(&raw(&["threshold=1"]), &d).unwrap();
        assert_eq!(whole["threshold"], serde_json::json!(1));
    }

    #[test]
    fn boolean_accepts_only_true_or_false() {
        let d = decls("  flag: { type: boolean }");
        let t = resolve(&raw(&["flag=true"]), &d).unwrap();
        assert_eq!(t["flag"], serde_json::json!(true));
        let f = resolve(&raw(&["flag=false"]), &d).unwrap();
        assert_eq!(f["flag"], serde_json::json!(false));
        // `1` / `yes` are rejected per the Alignment §"Boolean
        // strictness" decision: shell ergonomics don't justify
        // ambiguous parses for a verifier.
        for bad in ["1", "0", "yes", "no", "True", "FALSE"] {
            let err = resolve(&raw(&[&format!("flag={bad}")]), &d).unwrap_err();
            assert!(err.contains("boolean"), "rejecting `{bad}`: {err}");
        }
    }

    #[test]
    fn string_takes_value_literally() {
        // String values are NOT JSON-parsed — `--inputs name=foo`
        // gives the literal `foo`, never the JSON parse of `foo`
        // (which would error).
        let d = decls("  name: { type: string }");
        let out = resolve(&raw(&["name=hello world"]), &d).unwrap();
        assert_eq!(out["name"], serde_json::json!("hello world"));
    }

    #[test]
    fn array_parses_as_json() {
        let d = decls("  roles: { type: array }");
        let out = resolve(&raw(&[r#"roles=["admin","viewer"]"#]), &d).unwrap();
        assert_eq!(out["roles"], serde_json::json!(["admin", "viewer"]));
    }

    #[test]
    fn array_rejects_object_json() {
        let d = decls("  roles: { type: array }");
        let err = resolve(&raw(&[r#"roles={"a":1}"#]), &d).unwrap_err();
        assert!(err.contains("array"), "error names expected type: {err}");
    }

    #[test]
    fn object_parses_as_json() {
        let d = decls("  flags: { type: object }");
        let out = resolve(&raw(&[r#"flags={"dark":true}"#]), &d).unwrap();
        assert_eq!(out["flags"], serde_json::json!({"dark": true}));
    }

    #[test]
    fn object_rejects_array_json() {
        let d = decls("  flags: { type: object }");
        let err = resolve(&raw(&[r#"flags=[1,2]"#]), &d).unwrap_err();
        assert!(err.contains("object"), "error names expected type: {err}");
    }

    #[test]
    fn missing_required_input_is_left_unbound_for_runtime_classification() {
        let d = decls("  count: { type: integer }");
        let out = resolve(&raw(&[]), &d).unwrap();
        assert!(!out.contains_key("count"));
    }

    #[test]
    fn unknown_input_errors() {
        let d = decls("  count: { type: integer }");
        let err = resolve(&raw(&["count=1", "bogus=3"]), &d).unwrap_err();
        assert!(
            err.contains("unknown input") && err.contains("bogus"),
            "got: {err}"
        );
    }

    #[test]
    fn declared_default_is_used_when_input_absent() {
        let d = decls("  name: { type: string, default: \"ws-default\" }");
        let out = resolve(&raw(&[]), &d).unwrap();
        assert_eq!(out["name"], serde_json::json!("ws-default"));
    }

    #[test]
    fn explicit_input_overrides_default() {
        let d = decls("  name: { type: string, default: \"ws-default\" }");
        let out = resolve(&raw(&["name=other"]), &d).unwrap();
        assert_eq!(out["name"], serde_json::json!("other"));
    }

    #[test]
    fn object_default_with_non_string_keys_errors() {
        // YAML allows non-string mapping keys; JSON does not. Silently
        // dropping such entries would mutate the author's default —
        // surface it as a user-facing error from `resolve_inputs`.
        let d = decls("  flags: { type: object, default: { 1: x } }");
        let err = resolve(&raw(&[]), &d).unwrap_err();
        assert!(
            err.contains("flags") && err.contains("non-string"),
            "error names the input and the cause: {err}"
        );
    }

    // ---- #151: `--inputs` merged-token resolution (`@file` typed
    // values + `KEY=VALUE` raw values; last-wins handled in
    // `inputs::merge_inputs`) ----

    #[test]
    fn at_file_typed_value_supplies_input_when_no_flag() {
        // An `@file` contributes already-typed JSON; it resolves when no
        // `KEY=VALUE` token mentions the key.
        let d = decls("  count: { type: integer }");
        let out = resolve_inputs(
            &typed(&[("count", serde_json::json!(7))]),
            &BTreeMap::new(),
            &d,
        )
        .unwrap();
        assert_eq!(out["count"], serde_json::json!(7));
    }

    #[test]
    fn at_file_typed_value_validates_against_declared_type() {
        // A file value whose JSON shape doesn't match the declared
        // `InputType` is a real authoring error — surface it as a
        // CLI-side failure, not as a confusing runtime
        // `Inconclusive(TypeMismatch)` later.
        let d = decls("  count: { type: integer }");
        let err = resolve_inputs(
            &typed(&[("count", serde_json::json!("not a number"))]),
            &BTreeMap::new(),
            &d,
        )
        .unwrap_err();
        assert!(
            err.contains("count") && err.contains("integer"),
            "got: {err}"
        );
    }

    #[test]
    fn unknown_input_from_at_file_is_an_error() {
        let d = decls("  count: { type: integer }");
        let err = resolve_inputs(
            &typed(&[
                ("bogus", serde_json::json!(1)),
                ("count", serde_json::json!(1)),
            ]),
            &BTreeMap::new(),
            &d,
        )
        .unwrap_err();
        assert!(
            err.contains("unknown input") && err.contains("bogus"),
            "got: {err}"
        );
    }

    #[test]
    fn flag_value_overrides_default() {
        // Resolution order: `--inputs` (raw or typed) > declared default
        // > error.
        let d = decls("  name: { type: string, default: ws-default }");
        let out = resolve(&raw(&["name=from-flag"]), &d).unwrap();
        assert_eq!(out["name"], serde_json::json!("from-flag"));
    }

    #[test]
    fn at_file_value_overrides_default() {
        let d = decls("  name: { type: string, default: ws-default }");
        let out = resolve_inputs(
            &typed(&[("name", serde_json::json!("from-file"))]),
            &BTreeMap::new(),
            &d,
        )
        .unwrap();
        assert_eq!(out["name"], serde_json::json!("from-file"));
    }

    // ---- #68: selected-profile input resolution (precedence:
    // --inputs (last-wins) > selected profile > VD default) ----

    #[test]
    fn env_supplies_input_when_nothing_higher_does() {
        let d = decls("  base_url: { type: string }");
        let mut env = BTreeMap::new();
        env.insert("base_url".into(), serde_json::json!("https://staging"));
        let out = resolve_inputs(&merged(&[]), &env, &d).unwrap();
        assert_eq!(out["base_url"], serde_json::json!("https://staging"));
    }

    #[test]
    fn explicit_inputs_override_env() {
        let d = decls("  base_url: { type: string }");
        let mut env = BTreeMap::new();
        env.insert("base_url".into(), serde_json::json!("https://staging"));
        let out = resolve_inputs(&merged(&["base_url=from-flag"]), &env, &d).unwrap();
        assert_eq!(out["base_url"], serde_json::json!("from-flag"));
    }

    #[test]
    fn at_file_and_flag_both_override_env() {
        let d = decls("  base_url: { type: string }");
        let mut env = BTreeMap::new();
        env.insert("base_url".into(), serde_json::json!("from-env"));
        // an `@file` typed value beats env
        let out = resolve_inputs(
            &typed(&[("base_url", serde_json::json!("from-file"))]),
            &env,
            &d,
        )
        .unwrap();
        assert_eq!(out["base_url"], serde_json::json!("from-file"));
        // a `KEY=VALUE` raw value beats env
        let out = resolve_inputs(&merged(&["base_url=from-flag"]), &env, &d).unwrap();
        assert_eq!(out["base_url"], serde_json::json!("from-flag"));
    }

    #[test]
    fn vd_default_is_the_floor_below_env() {
        let d = decls("  base_url: { type: string, default: from-default }");
        // env supplies → env wins over the default
        let mut env = BTreeMap::new();
        env.insert("base_url".into(), serde_json::json!("from-env"));
        let out = resolve_inputs(&merged(&[]), &env, &d).unwrap();
        assert_eq!(out["base_url"], serde_json::json!("from-env"));
        // env absent → default is the floor
        let out = resolve_inputs(&merged(&[]), &BTreeMap::new(), &d).unwrap();
        assert_eq!(out["base_url"], serde_json::json!("from-default"));
    }

    // ---- #346: leaf-declared process environment fallback

    fn resolve_with_process_env(
        tokens: &[&str],
        selected: &BTreeMap<String, serde_json::Value>,
        decls: &BTreeMap<String, InputDecl>,
        process: &[(&str, &str)],
    ) -> BTreeMap<String, serde_json::Value> {
        resolve_inputs_with_env(&merged(tokens), selected, decls, |name| {
            process
                .iter()
                .find_map(|(key, value)| (*key == name).then(|| (*value).to_string()))
        })
        .unwrap()
    }

    #[test]
    fn explicit_input_beats_declared_process_env() {
        let d = decls("  base_url: { type: string, env: APP_BASE_URL }");
        let out = resolve_with_process_env(
            &["base_url=from-flag"],
            &BTreeMap::new(),
            &d,
            &[("APP_BASE_URL", "from-process")],
        );
        assert_eq!(out["base_url"], serde_json::json!("from-flag"));
    }

    #[test]
    fn selected_profile_beats_declared_process_env() {
        let d = decls("  base_url: { type: string, env: APP_BASE_URL }");
        let selected =
            BTreeMap::from([("base_url".to_string(), serde_json::json!("from-selected"))]);
        let out = resolve_with_process_env(&[], &selected, &d, &[("APP_BASE_URL", "from-process")]);
        assert_eq!(out["base_url"], serde_json::json!("from-selected"));
    }

    #[test]
    fn declared_process_env_beats_default() {
        let d = decls("  base_url: { type: string, env: APP_BASE_URL, default: from-default }");
        let out = resolve_with_process_env(
            &[],
            &BTreeMap::new(),
            &d,
            &[("APP_BASE_URL", "from-process")],
        );
        assert_eq!(out["base_url"], serde_json::json!("from-process"));
    }

    #[test]
    fn non_secret_env_input_is_not_registered_for_masking() {
        let d = decls("  base_url: { type: string, env: APP_BASE_URL }");
        let out = resolve_with_process_env(
            &[],
            &BTreeMap::new(),
            &d,
            &[("APP_BASE_URL", "visible-value")],
        );
        let registry = secret_registry(&out, &d);
        assert_eq!(registry.mask("visible-value").text, "visible-value");
    }

    #[test]
    fn env_key_with_no_declared_input_is_ignored() {
        // A profile may carry keys consumed only via `$env.<key>`;
        // such a key matching no declared input must not error.
        let d = decls("  base_url: { type: string }");
        let mut env = BTreeMap::new();
        env.insert("base_url".into(), serde_json::json!("https://staging"));
        env.insert("db_url".into(), serde_json::json!("postgres://x"));
        let out = resolve_inputs(&merged(&[]), &env, &d).unwrap();
        assert_eq!(out["base_url"], serde_json::json!("https://staging"));
        assert!(!out.contains_key("db_url"));
    }

    #[test]
    fn profile_value_type_mismatch_is_an_error() {
        let d = decls("  count: { type: integer }");
        let mut env = BTreeMap::new();
        env.insert("count".into(), serde_json::json!("not a number"));
        let err = resolve_inputs(&merged(&[]), &env, &d).unwrap_err();
        assert!(
            err.contains("count") && err.contains("profile"),
            "got: {err}"
        );
    }

    #[test]
    fn profile_is_supported_and_retired_environment_alias_is_rejected() {
        for command in ["run", "resolve"] {
            let parsed = Cli::try_parse_from(["duhem", command, "v.yml", "--profile", "prod"])
                .expect("profile parses");
            match parsed.cmd {
                Some(Cmd::Run { profile, .. } | Cmd::Resolve { profile, .. }) => {
                    assert_eq!(profile.as_deref(), Some("prod"))
                }
                _ => panic!("expected Run or Resolve"),
            }
            let error = Cli::try_parse_from(["duhem", command, "v.yml", "--environment", "prod"])
                .unwrap_err();
            assert_eq!(error.kind(), clap::error::ErrorKind::UnknownArgument);
        }
    }

    #[test]
    fn dry_run_flag_parses_and_defaults_false() {
        let default = Cli::try_parse_from(["duhem", "run", "v.yml"]).expect("parse");
        match default.cmd {
            Some(Cmd::Run { dry_run, .. }) => assert!(!dry_run, "default off"),
            _ => panic!("expected Run"),
        }
        let opted = Cli::try_parse_from(["duhem", "run", "v.yml", "--dry-run"]).expect("parse");
        match opted.cmd {
            Some(Cmd::Run { dry_run, .. }) => assert!(dry_run, "--dry-run opts in"),
            _ => panic!("expected Run"),
        }
    }

    /// Spec on #151: `--seed`, `--headed`, and `--inputs-file` were
    /// pruned from `duhem run`. clap must now reject each as an unknown
    /// argument (the breaking CLI surface change). The black-box
    /// stderr/exit-code shape is pinned in `run_flags.rs`; here we pin
    /// the parser rejection.
    #[test]
    fn removed_flags_are_rejected_by_clap() {
        assert!(
            Cli::try_parse_from(["duhem", "run", "v.yml", "--seed", "42"]).is_err(),
            "--seed should be unknown"
        );
        assert!(
            Cli::try_parse_from(["duhem", "run", "v.yml", "--headed"]).is_err(),
            "--headed should be unknown"
        );
        assert!(
            Cli::try_parse_from(["duhem", "run", "v.yml", "--inputs-file", "x.yml"]).is_err(),
            "--inputs-file should be unknown"
        );
    }

    #[test]
    fn env_lifecycle_flags_parse_and_default_off() {
        // Spec on #50: `--no-env-up` and `--keep-env` are independent
        // escape hatches; both default off so the runtime manages the
        // full lifecycle when `provision:` is present.
        let default = Cli::try_parse_from(["duhem", "run", "v.yml"]).expect("parse");
        match default.cmd {
            Some(Cmd::Run {
                no_env_up,
                keep_env,
                ..
            }) => {
                assert!(!no_env_up, "default off");
                assert!(!keep_env, "default off");
            }
            _ => panic!("expected Run"),
        }
        let opted = Cli::try_parse_from(["duhem", "run", "v.yml", "--no-env-up", "--keep-env"])
            .expect("parse");
        match opted.cmd {
            Some(Cmd::Run {
                no_env_up,
                keep_env,
                ..
            }) => {
                assert!(no_env_up);
                assert!(keep_env);
            }
            _ => panic!("expected Run"),
        }
    }

    #[test]
    fn keep_env_help_describes_both_cleanup_layers() {
        let command = Cli::command();
        let run = command.find_subcommand("run").expect("run subcommand");
        let help = run.clone().render_long_help().to_string();
        assert!(help.contains("Skip leaf `teardown:` and `provision.down:`"));
        assert!(help.contains("leaving the world as the run left it"));
    }

    // ---- #69: manifest discovery (`-f`/`--file`, optional path) ----

    #[test]
    fn file_override_parses_and_path_is_optional() {
        // `-f` supplies the manifest path and the positional `path` may
        // be omitted entirely (discovery handles the bare invocation).
        let with_file =
            Cli::try_parse_from(["duhem", "run", "-f", "ops/duhem.yml"]).expect("parse");
        match with_file.cmd {
            Some(Cmd::Run { path, file, .. }) => {
                assert!(path.is_none(), "positional path absent");
                assert_eq!(file, Some(PathBuf::from("ops/duhem.yml")));
            }
            _ => panic!("expected Run"),
        }
        // Long form `--file` is the documented alias for `-f`.
        let long = Cli::try_parse_from(["duhem", "run", "--file", "ops/duhem.yml"]).expect("parse");
        match long.cmd {
            Some(Cmd::Run { file, .. }) => assert_eq!(file, Some(PathBuf::from("ops/duhem.yml"))),
            _ => panic!("expected Run"),
        }
        // Bare `duhem run` (no path, no `-f`) parses — discovery runs.
        let bare = Cli::try_parse_from(["duhem", "run"]).expect("parse");
        match bare.cmd {
            Some(Cmd::Run { path, file, .. }) => {
                assert!(path.is_none());
                assert!(file.is_none());
            }
            _ => panic!("expected Run"),
        }
    }

    #[test]
    fn file_flag_conflicts_with_positional_path() {
        // `-f` and a positional `path` are mutually exclusive at the
        // clap level (issue #69 §Design).
        let err = Cli::try_parse_from(["duhem", "run", "v.yml", "-f", "ops/duhem.yml"]);
        assert!(err.is_err(), "positional path + -f must conflict");
    }
}
