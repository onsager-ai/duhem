use std::collections::BTreeMap;
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Output, Stdio};

use duhem_evidence::{EventPayload, RunOrigin, SqliteStore, Store};
use duhem_judge::{InconclusiveCause, VerdictState};
use duhem_schema::VerificationDefinition;
use serde_json::Value;

fn cli(cwd: &Path) -> Command {
    let mut command = Command::new(env!("CARGO_BIN_EXE_duhem"));
    command
        .current_dir(cwd)
        .env_remove("DUHEM_SHARD")
        .env_remove("DUHEM_RUN_ID")
        .env_remove("DUHEM_SERVER_URL")
        .env_remove("DUHEM_HUB_URL")
        .env_remove("DUHEM_SERVER_TOKEN")
        .env_remove("DUHEM_PARENT_RUN_ID")
        .env_remove("DUHEM_PARENT_DB_PATH");
    command
}

fn assert_success(output: &Output) {
    assert!(
        output.status.success(),
        "stdout: {}\nstderr: {}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
}

#[test]
fn all_commands_report_the_fragment_location_for_an_unbound_locator() {
    let temp = tempfile::tempdir().unwrap();
    let cwd = temp.path();
    std::fs::write(
        cwd.join("leaf.yml"),
        "verification: Missing locator\nincludes: [{ criteria: shared.yml }]\ncriteria: []\n",
    )
    .unwrap();
    std::fs::write(
        cwd.join("shared.yml"),
        "\
criteria:
  - id: SH-1
    description: The bound heading is visible.
    checks:
      - id: SH-1.1
        steps:
          - uses: ui/assert-element
            with: { locator: $pages.app.title, expected: visible }
",
    )
    .unwrap();
    for args in [
        &["validate", "leaf.yml"][..],
        &["resolve", "leaf.yml", "--format", "json"],
        &["run", "--file", "leaf.yml", "--no-live", "--db", "run.db"],
    ] {
        let output = cli(cwd).args(args).output().unwrap();
        let message = format!(
            "{}{}",
            String::from_utf8_lossy(&output.stdout),
            String::from_utf8_lossy(&output.stderr)
        );
        assert!(
            message.contains("shared.yml:8:") && message.contains("unknown page locator"),
            "{message}"
        );
    }
    assert!(!cwd.join("run.db").exists());
}

#[test]
fn expanded_steps_report_their_authored_file_and_line() {
    let temp = tempfile::tempdir().unwrap();
    let cwd = temp.path();
    for (action, inside, after, inside_error, after_error) in [
        (
            "ui/assert-element",
            "locator: $pages.app.inside, expected: visible",
            "locator: $pages.app.after, expected: visible",
            "unknown page locator `$pages.app.inside`",
            "unknown page locator `$pages.app.after`",
        ),
        (
            "cli/invoke",
            "command: 'true', bad_inside: true",
            "command: 'true', bad_after: true",
            "no `with:` field `bad_inside`",
            "no `with:` field `bad_after`",
        ),
    ] {
        let leaf = format!(
            "\
verification: Bound flows
includes: [{{ criteria: shared.yml }}]
flows:
  shared_flow:
    steps:
      - uses: cli/invoke
        with: {{ command: 'true' }}
      - uses: {action}
        with: {{ {inside} }}
criteria: []
"
        );
        for phase in ["steps", "setup"] {
            let fragment = format!(
                "\
criteria:
  - id: SH-1
    description: An action from a flow precedes an authored check step.
    checks:
      - id: SH-1.1
        {phase}:
          - call: shared_flow
          - uses: {action}
            with: {{ {after} }}
        assertions: ['true']
"
            );
            std::fs::write(cwd.join("leaf.yml"), &leaf).unwrap();
            std::fs::write(cwd.join("shared.yml"), &fragment).unwrap();
            for args in [
                &["validate", "leaf.yml"][..],
                &["resolve", "leaf.yml", "--format", "json"],
                &["run", "--file", "leaf.yml", "--no-live", "--db", "run.db"],
            ] {
                let output = cli(cwd).args(args).output().unwrap();
                let message = format!(
                    "{}{}",
                    String::from_utf8_lossy(&output.stdout),
                    String::from_utf8_lossy(&output.stderr)
                );
                for (file, source, field, problem) in [
                    ("leaf.yml", &leaf, inside, inside_error),
                    ("shared.yml", &fragment, after, after_error),
                ] {
                    let line = source
                        .lines()
                        .position(|line| line.contains(field))
                        .unwrap()
                        + 1;
                    let location = format!("{file}:{line}:");
                    let diagnostics: Vec<_> = message
                        .lines()
                        .filter(|line| line.contains(problem))
                        .collect();
                    assert!(!diagnostics.is_empty(), "{message}");
                    assert!(
                        diagnostics.iter().all(|line| line.contains(&location)),
                        "expected {location} for {problem}: {message}"
                    );
                }
            }
            assert!(!cwd.join("run.db").exists());
        }
    }
}

#[tokio::test]
async fn definition_provenance_precedes_native_filtering_and_sharding() {
    let temp = tempfile::tempdir().unwrap();
    let cwd = temp.path();
    let command = serde_json::to_string(env!("CARGO_BIN_EXE_duhem")).unwrap();
    std::fs::write(
        cwd.join("leaf.yml"),
        format!(
            "\
verification: Imported criterion with native verification
includes: [{{ criteria: shared.yml }}]
native:
  - id: version
    command: [{command}, --version]
criteria: []
"
        ),
    )
    .unwrap();
    std::fs::write(
        cwd.join("shared.yml"),
        "\
criteria:
  - id: SH-1
    description: The shared assertion passes.
    checks: [{ id: SH-1.1, assertions: ['true'] }]
",
    )
    .unwrap();
    let resolved = cli(cwd)
        .args(["resolve", "leaf.yml", "--format", "json"])
        .output()
        .unwrap();
    assert_success(&resolved);
    let resolved: Value = serde_json::from_slice(&resolved.stdout).unwrap();
    let expected = &resolved["verifications"][0]["definition_provenance"];
    assert!(expected["definition_digest"].is_string(), "{resolved}");

    let mut native_shards = 0;
    for (name, selection) in [
        ("full", &[][..]),
        ("filtered", &["--filter", "SH-1"]),
        ("shard-one", &["--shard", "1/2"]),
        ("shard-two", &["--shard", "2/2"]),
    ] {
        let db = cwd.join(format!("{name}.db"));
        let output = cli(cwd)
            .env("DUHEM_RUN_ID", "criteria-imports-native")
            .args(["run", "--file", "leaf.yml", "--no-live", "--db"])
            .arg(&db)
            .args(selection)
            .output()
            .unwrap();
        assert_success(&output);
        let store = SqliteStore::open(db).await.unwrap();
        let runs = store.list_runs().await.unwrap();
        let origin = name.starts_with("shard-").then_some(RunOrigin::Shard);
        let runs: Vec<_> = runs
            .iter()
            .filter(|run| run.lineage.origin == origin)
            .collect();
        assert_eq!(runs.len(), 1, "{name}");
        let events = store.run_events(&runs[0].run_id).await.unwrap();
        let EventPayload::RunStarted {
            definition_provenance: Some(provenance),
            ..
        } = &events[0].payload
        else {
            panic!("missing definition provenance for {name}");
        };
        assert_eq!(
            &serde_json::to_value(provenance).unwrap(),
            expected,
            "{name}"
        );
        let ran_native = events
            .iter()
            .any(|event| matches!(event.payload, EventPayload::NativeRunFinished { .. }));
        match name {
            "full" => assert!(ran_native),
            "filtered" => assert!(!ran_native),
            _ => native_shards += usize::from(ran_native),
        }
    }
    assert_eq!(native_shards, 1);
}

fn assert_authored_diagnostic(
    cwd: &Path,
    commands: &[&[&str]],
    file: &str,
    source: &str,
    field: &str,
    diagnostic: &str,
) {
    let line = source
        .lines()
        .position(|line| line.contains(field))
        .unwrap()
        + 1;
    let expected = format!("{file}:{line}:");
    for args in commands {
        let output = cli(cwd).args(*args).output().unwrap();
        let message = format!(
            "{}{}",
            String::from_utf8_lossy(&output.stdout),
            String::from_utf8_lossy(&output.stderr)
        );
        let mut errors = message
            .lines()
            .filter(|line| line.contains(diagnostic))
            .peekable();
        assert!(errors.peek().is_some(), "{args:?}: {message}");
        assert!(
            errors.all(|line| line.contains(&expected)),
            "{args:?}: expected {expected}: {message}"
        );
    }
}

#[test]
fn inline_loop_reports_the_fragment_step_after_an_expanded_flow() {
    let temp = tempfile::tempdir().unwrap();
    let cwd = temp.path();
    std::fs::write(
        cwd.join("leaf.yml"),
        "\
verification: Inline loop origins
includes: [{ criteria: shared.yml }]
inputs:
  values: { type: array, default: [one] }
flows:
  helper:
    steps:
      - uses: cli/invoke
        with: { command: 'true' }
      - uses: cli/invoke
        with: { command: 'true' }
criteria: []
",
    )
    .unwrap();
    for phase in ["steps", "setup"] {
        let fragment = format!(
            "\
criteria:
  - id: SH-1
    description: Inline loop preserves the authored steps.
    checks:
      - id: SH-1.1
        {phase}:
          - for_each: $inputs.values
            as: item
            max: 1
            steps:
              - call: helper
              - uses: cli/invoke
                with: {{ command: 'true', loop_typo: true }}
        assertions: ['true']
"
        );
        std::fs::write(cwd.join("shared.yml"), &fragment).unwrap();
        assert_authored_diagnostic(
            cwd,
            &[
                &["validate", "leaf.yml"],
                &["resolve", "leaf.yml", "--format", "json"],
                &["run", "--file", "leaf.yml", "--no-live", "--db", "run.db"],
            ],
            "shared.yml",
            &fragment,
            "loop_typo",
            "no `with:` field `loop_typo`",
        );
        assert!(!cwd.join("run.db").exists());
    }
}

#[test]
fn inherited_flows_report_their_own_manifest_or_catalog_file() {
    let temp = tempfile::tempdir().unwrap();
    let cwd = temp.path();
    std::fs::write(
        cwd.join("leaf.yml"),
        "verification: Inherited flows\nincludes: [{ criteria: shared.yml }]\ncriteria: []\n",
    )
    .unwrap();
    std::fs::write(
        cwd.join("shared.yml"),
        "\
criteria:
  - id: SH-1
    description: The check uses the suite flow.
    checks:
      - id: SH-1.1
        steps: [{ call: helper }]
        assertions: ['true']
",
    )
    .unwrap();
    let root = "manifest_version: 1\nverifications: [{ path: leaf.yml }]\n";
    for (action, field, diagnostic) in [
        (
            "cli/invoke",
            "command: 'true', inherited_typo: true",
            "no `with:` field `inherited_typo`",
        ),
        (
            "ui/assert-element",
            "locator: $pages.app.inherited, expected: visible",
            "unknown page locator `$pages.app.inherited`",
        ),
    ] {
        let flows = format!(
            "\
flows:
  helper:
    steps:
      - uses: cli/invoke
        with: {{ command: 'true' }}
      - uses: {action}
        with: {{ {field} }}
"
        );
        for include in [None, Some("{ catalog: catalog.yml }"), Some("catalog.yml")] {
            let (file, source) = match include {
                None => {
                    let source = format!("{root}{flows}");
                    std::fs::write(cwd.join("duhem.yml"), &source).unwrap();
                    ("duhem.yml", source)
                }
                Some(include) => {
                    std::fs::write(cwd.join("catalog.yml"), &flows).unwrap();
                    std::fs::write(
                        cwd.join("duhem.yml"),
                        format!("{root}includes: [{include}]\n"),
                    )
                    .unwrap();
                    ("catalog.yml", flows.clone())
                }
            };
            assert_authored_diagnostic(
                cwd,
                &[
                    &["validate", "duhem.yml"],
                    &["resolve", "duhem.yml", "--format", "json"],
                    &["run", "duhem.yml", "--no-live", "--db", "run.db"],
                    &["run", "--file", "leaf.yml", "--no-live", "--db", "run.db"],
                ],
                file,
                &source,
                field,
                diagnostic,
            );
            assert!(!cwd.join("run.db").exists());
        }
    }
}

#[tokio::test]
async fn missing_required_input_blocks_imported_checks_before_dispatch() {
    let temp = tempfile::tempdir().unwrap();
    let cwd = temp.path();
    std::fs::write(
        cwd.join("leaf.yml"),
        "verification: Missing binding\nincludes: [{ criteria: shared.yml }]\ninputs: { title: { type: string } }\ncriteria: []\n",
    ).unwrap();
    std::fs::write(
        cwd.join("shared.yml"),
        r#"
criteria:
  - id: SH-1
    description: The declared target title must be supplied.
    checks:
      - id: SH-1.1
        steps:
          - uses: cli/invoke
            with: { command: "printf 'would run'" }
        assertions:
          - $inputs.title == 'Expected'
"#,
    )
    .unwrap();
    let output = cli(cwd)
        .args(["run", "--file", "leaf.yml", "--no-live", "--db", "run.db"])
        .output()
        .unwrap();
    assert!(!output.status.success());
    let store = SqliteStore::open(cwd.join("run.db")).await.unwrap();
    let records = store.list_runs().await.unwrap();
    assert_eq!(
        records.len(),
        1,
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    assert_eq!(
        records[0].verdict,
        Some(VerdictState::Inconclusive(
            InconclusiveCause::EnvironmentError
        ))
    );
    let events = store.run_events(&records[0].run_id).await.unwrap();
    assert!(
        !events
            .iter()
            .any(|event| matches!(event.payload, EventPayload::StepStarted { .. }))
    );
}

struct Server(Child);

impl Drop for Server {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

#[tokio::test]
#[ignore = "requires Node and the Playwright Chromium sidecar"]
async fn two_apps_run_the_same_fragment_and_record_the_resolved_definition() {
    let repo = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../..")
        .canonicalize()
        .unwrap();
    let example = PathBuf::from("verifications/criteria-imports-example");
    let mut server = Server(
        Command::new("node")
            .current_dir(&repo)
            .arg(example.join("server.mjs"))
            .arg("0")
            .stdout(Stdio::piped())
            .spawn()
            .unwrap(),
    );
    let mut address = String::new();
    BufReader::new(server.0.stdout.take().unwrap())
        .read_line(&mut address)
        .unwrap();
    assert!(
        address.starts_with("http://127.0.0.1:"),
        "server output: {address}"
    );
    let binding = format!("base_url={}", address.trim());
    let temp = tempfile::tempdir().unwrap();

    let mut alpha_provenance = None;
    for (file, direct, wrong_title) in [
        ("alpha.yml", true, false),
        ("duhem.yml", false, false),
        ("alpha.yml", true, true),
    ] {
        let path = example.join(file);
        assert_success(&cli(&repo).arg("validate").arg(&path).output().unwrap());

        let mut resolve = cli(&repo);
        resolve.arg("resolve").arg(&path).args([
            "--format",
            "json",
            "--provenance",
            "--inputs",
            &binding,
        ]);
        if wrong_title {
            resolve.args(["--inputs", "title=Wrong title"]);
        }
        let output = resolve.output().unwrap();
        assert_success(&output);
        let resolution: Value = serde_json::from_slice(&output.stdout).unwrap();
        let resolved = resolution["verifications"].as_array().unwrap();
        assert_eq!(resolved.len(), if direct { 1 } else { 2 });
        assert!(resolution.get("errors").is_none(), "{resolution}");

        let db = temp
            .path()
            .join(format!("evidence-{file}-{wrong_title}.db"));
        let mut run = cli(&repo);
        run.arg("run");
        if direct {
            run.arg("--file");
        }
        run.arg(&path)
            .args(["--no-live", "--inputs", &binding, "--db"])
            .arg(&db);
        if wrong_title {
            run.args(["--inputs", "title=Wrong title"]);
        }
        let output = run.output().unwrap();
        if wrong_title {
            assert!(!output.status.success(), "wrong title unexpectedly passed");
        } else {
            assert_success(&output);
        }

        let store = SqliteStore::open(db).await.unwrap();
        let runs: Vec<_> = store
            .list_runs()
            .await
            .unwrap()
            .into_iter()
            .filter(|run| direct || run.lineage.origin == Some(RunOrigin::Suite))
            .collect();
        assert_eq!(runs.len(), resolved.len());
        for run in runs {
            let events = store.run_events(&run.run_id).await.unwrap();
            let EventPayload::RunStarted {
                verification_path,
                definition: Some(snapshot),
                definition_provenance: Some(provenance),
                ..
            } = &events[0].payload
            else {
                panic!("run header must carry the composed definition");
            };
            let effective = resolved
                .iter()
                .find(|v| v["source"].as_str() == Some(verification_path))
                .unwrap();
            assert!(effective.get("errors").is_none(), "{effective}");
            let recorded = VerificationDefinition::from_yaml_str(snapshot).unwrap();
            let alpha = verification_path.ends_with("alpha.yml");
            let expected = if alpha {
                vec!["SH-1", "ALPHA-1"]
            } else {
                vec!["SH-1"]
            };
            assert_eq!(
                recorded
                    .criteria
                    .iter()
                    .map(|c| c.id.as_str())
                    .collect::<Vec<_>>(),
                expected
            );
            assert_eq!(
                effective["document"]["criteria"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|c| c["id"].as_str().unwrap())
                    .collect::<Vec<_>>(),
                expected
            );
            assert_eq!(
                effective["definition_provenance"],
                serde_json::to_value(provenance).unwrap()
            );
            assert_eq!(
                provenance.criteria_imports[0].source,
                "verifications/criteria-imports-example/shared.yml"
            );
            if alpha {
                assert_eq!(
                    &*alpha_provenance.get_or_insert_with(|| provenance.clone()),
                    provenance
                );
            }
            let verdicts: BTreeMap<_, _> = events
                .iter()
                .filter_map(|event| match &event.payload {
                    EventPayload::CheckFinished {
                        check_id, verdict, ..
                    } => Some((check_id.as_str(), *verdict)),
                    _ => None,
                })
                .collect();
            assert_eq!(
                verdicts["SH-1.1"],
                if wrong_title {
                    VerdictState::Fail
                } else {
                    VerdictState::Pass
                }
            );
            if alpha {
                assert_eq!(verdicts["ALPHA-1.1"], VerdictState::Pass);
            }
        }
    }
}
