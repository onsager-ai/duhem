use std::path::{Path, PathBuf};
use std::process::{Command, Output};

const FLOWS: &str = r#"flows:
  echo:
    params:
      text: { type: string }
      unused: { type: object }
      count: { type: number }
    steps:
      - uses: db/query
        with:
          connection: 'sqlite::memory:'
          sql: 'select ?'
          params: [$params.text]
"#;

const INPUTS: &str = r#"verification: flow calls
inputs:
  message: { type: string, default: hello }
  number: { type: integer, default: 7 }
  options: { type: object, default: { word: hello } }
  rows: { type: array, default: [{ word: hello }] }
"#;

const MANIFEST: &str = r#"manifest_version: 1
includes: [{ catalog: catalog.yml }]
inputs:
  shared: { type: string, default: hello }
  shared_number: { type: integer, default: 7 }
  manifest_only: { type: string, default: hidden }
verifications: [{ path: case.yml }]
"#;

const VALID: &str = "call: echo\nwith: {text: $inputs.message, unused: {}, count: 1}";

struct Suite {
    temp: tempfile::TempDir,
    leaf: PathBuf,
    manifest: PathBuf,
    catalog: PathBuf,
}

impl Suite {
    fn new() -> Self {
        let temp = tempfile::tempdir().unwrap();
        std::fs::create_dir(temp.path().join(".git")).unwrap();
        let provision = temp.path().join(provision_script());
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            std::fs::write(&provision, "#!/bin/sh\nmkdir provisioned\n").unwrap();
            std::fs::set_permissions(&provision, std::fs::Permissions::from_mode(0o755)).unwrap();
        }
        #[cfg(windows)]
        std::fs::write(&provision, "@mkdir provisioned\r\n").unwrap();
        Self {
            leaf: temp.path().join("case.yml"),
            manifest: temp.path().join("duhem.yml"),
            catalog: temp.path().join("catalog.yml"),
            temp,
        }
    }

    fn write(&self, inherited: bool, flows: &str, body: &str) -> String {
        let mut leaf = INPUTS.to_owned();
        if inherited {
            std::fs::write(&self.manifest, MANIFEST).unwrap();
            std::fs::write(&self.catalog, flows).unwrap();
            leaf.push_str("  shared: { inherit: true }\n  shared_number: { inherit: true }\n");
        } else {
            leaf.push_str(flows);
        }
        leaf.push_str(body);
        std::fs::write(&self.leaf, &leaf).unwrap();
        leaf
    }

    fn cli(&self, command: &str, inherited: bool, extra: &[&str]) -> Output {
        let mut process = Command::new(env!("CARGO_BIN_EXE_duhem"));
        process
            .current_dir(self.temp.path())
            .env_remove("DUHEM_RUN_ID")
            .env_remove("DUHEM_SHARD")
            .arg(command);
        match command {
            "run" => {
                process
                    .arg("--file")
                    .arg(&self.leaf)
                    .args(["--no-live", "--db", "evidence.db"]);
            }
            "validate" | "resolve" => {
                process.arg(if inherited {
                    &self.manifest
                } else {
                    &self.leaf
                });
                if command == "resolve" {
                    process.args(["--format", "json"]);
                }
            }
            _ => unreachable!(),
        }
        process.args(extra).output().unwrap()
    }

    fn assert_diagnostic(&self, inherited: bool, coordinate: &str, message: &str, stage: &str) {
        for command in ["validate", "resolve", "run"] {
            let output = self.cli(command, inherited, &[]);
            let stderr = String::from_utf8_lossy(&output.stderr);
            let diagnostic = if command == "resolve" {
                let report: serde_json::Value = serde_json::from_slice(&output.stdout).unwrap();
                let errors = if stage == "load" {
                    &report["errors"]
                } else {
                    &report["verifications"][0]["errors"]
                };
                let errors = errors.as_array().unwrap();
                assert_eq!(errors.len(), 1, "{report}");
                assert_eq!(errors[0]["stage"], stage, "{report}");
                errors[0]["message"].as_str().unwrap().to_owned()
            } else {
                assert!(!output.status.success(), "{command}: {stderr}");
                stderr.into_owned()
            };
            assert!(
                diagnostic
                    .lines()
                    .any(|line| line.contains(coordinate) && line.contains(message)),
                "{command}: expected {coordinate} {message}, got {diagnostic}"
            );
            assert_eq!(
                diagnostic.matches(message).count(),
                1,
                "{command}: {diagnostic}"
            );
            assert!(!self.temp.path().join("evidence.db").exists());
            assert!(!self.temp.path().join("provisioned").exists());
            assert!(!self.temp.path().join("stepped").exists());
        }
    }
}

fn coordinate(path: &Path, source: &str, marker: &str) -> String {
    let (line, text) = source
        .lines()
        .enumerate()
        .filter(|(_, text)| text.contains(marker))
        .last()
        .unwrap();
    format!(
        "{}:{}:{}:",
        path.display(),
        line + 1,
        text.find(marker).unwrap() + 1
    )
}

fn provision_script() -> &'static str {
    if cfg!(windows) {
        "provision.cmd"
    } else {
        "provision.sh"
    }
}

fn body(in_setup: bool, call: &str) -> String {
    let mut body = format!("provision:\n  up: ./{}\n", provision_script());
    if in_setup {
        body.push_str("setup:\n");
        append_steps(&mut body, 2, call);
    }
    body.push_str(
        "criteria:\n  - id: AC\n    description: flow bindings\n    checks:\n      - id: C\n",
    );
    if !in_setup {
        body.push_str("        steps:\n");
        append_steps(&mut body, 10, call);
    }
    body.push_str("        assertions: ['true']\n");
    body
}

fn append_steps(body: &mut String, indent: usize, call: &str) {
    for item in [
        "uses: cli/invoke\nwith: {command: ['git', 'init', 'stepped']}",
        VALID,
        call,
    ] {
        for (index, line) in item.lines().enumerate() {
            body.push_str(&" ".repeat(indent));
            body.push_str(if index == 0 { "- " } else { "  " });
            body.push_str(line);
            body.push('\n');
        }
    }
}

#[test]
fn invalid_bindings_report_the_authored_node_in_all_cli_loaders() {
    for inherited in [false, true] {
        let (number, absent) = if inherited {
            ("$inputs.shared_number", "$inputs.manifest_only")
        } else {
            ("$inputs.number", "$inputs.absent")
        };
        for in_setup in [false, true] {
            for wrapper in ["direct", "loop call", "inline loop"] {
                for (call, marker, message) in [
                    ("call: ech0".to_owned(), "call:", "unknown flow `ech0`"),
                    (
                        "call: echo".to_owned(),
                        "call:",
                        "is missing parameter `text`",
                    ),
                    (
                        "call: echo\nwith: {unused: {}, count: 1}".to_owned(),
                        "{unused:",
                        "is missing parameter `text`",
                    ),
                    (
                        "call: echo\nwith: {text: 7, unused: {}, count: 1}".to_owned(),
                        "7,",
                        "parameter `text` expects `string`, got `integer`",
                    ),
                    (
                        "call: echo\nwith: {text: null, unused: {}, count: 1}".to_owned(),
                        "null,",
                        "parameter `text` expects `string`, got `null`",
                    ),
                    (
                        format!("call: echo\nwith: {{text: {absent}, unused: {{}}, count: 1}}"),
                        absent,
                        "parameter `text` references undeclared input",
                    ),
                    (
                        format!("call: echo\nwith: {{text: {number}, unused: {{}}, count: 1}}"),
                        number,
                        "parameter `text` expects `string`, got `integer`",
                    ),
                    (
                        format!(
                            "call: echo\nwith:\n  text: $inputs.message\n  count: 1\n  unused: {{nested: ['$runtime.concat(\"prefix \", {absent})']}}"
                        ),
                        "'$runtime.concat",
                        "parameter `unused` references undeclared input",
                    ),
                    (
                        "call: echo\nwith: {text: ok, unused: {}, count: 1, typo: extra}"
                            .to_owned(),
                        "typo:",
                        "received unknown parameter `typo`",
                    ),
                ] {
                    // The direct call has a mapping body. The other two forms
                    // place those same fields under a loop or an inline step.
                    let call = match wrapper {
                        "direct" => call,
                        "loop call" => format!("for_each: $inputs.rows\nas: row\nmax: 1\n{call}"),
                        _ => format!(
                            "for_each: $inputs.rows\nas: row\nmax: 1\nsteps:\n  - {}",
                            call.replace('\n', "\n    ")
                        ),
                    };
                    let suite = Suite::new();
                    let leaf = suite.write(inherited, FLOWS, &body(in_setup, &call));
                    suite.assert_diagnostic(
                        inherited,
                        &coordinate(&suite.leaf, &leaf, marker),
                        message,
                        "load",
                    );
                }
            }
        }
    }
}

#[test]
fn dynamic_bindings_and_nested_flow_parameters_stay_valid() {
    for inherited in [false, true] {
        let suite = Suite::new();
        let mut flows = FLOWS.to_owned();
        flows.push_str(
            "  forward:\n    params: { value: { type: string } }\n    steps:\n      - call: echo\n        with: {text: $params.value, unused: {}, count: 1}\n",
        );
        let input = if inherited { "shared" } else { "message" };
        let source = format!(
            r#"
setup:
  - call: echo
    with: {{text: '  $inputs.{input}', unused: {{}}, count: 1}}
  - for_each: $inputs.rows
    as: row
    max: 1
    call: echo
    with: {{text: $row.word, unused: {{}}, count: 1}}
criteria:
  - id: AC
    description: dynamic calls
    checks:
      - id: C
        steps:
          - id: prior
            uses: db/query
            with: {{connection: 'sqlite::memory:', sql: 'select 1'}}
          - call: forward
            with: {{value: $inputs.options.word}}
          - for_each: $inputs.rows
            as: row
            max: 1
            steps:
              - steps:
                  - call: echo
                    with:
                      text: '$runtime.concat("$inputs.quoted ", $row.word)'
                      unused: {{prior: $steps.prior.outputs.row_count}}
                      count: 1
          - call: echo
            with: {{text: '$runtime.concat("rows ", $steps.prior.outputs.row_count)', unused: {{}}, count: 1}}
        assertions: ['true']
"#
        );
        suite.write(inherited, &flows, &source);
        for command in ["validate", "resolve", "run"] {
            let extra: &[&str] = if inherited && command == "run" {
                &["--inputs", "shared=hello"]
            } else {
                &[]
            };
            let out = suite.cli(command, inherited, extra);
            assert!(
                out.status.success(),
                "{command}: {}\n{}",
                String::from_utf8_lossy(&out.stdout),
                String::from_utf8_lossy(&out.stderr)
            );
            if command == "resolve" {
                let report: serde_json::Value = serde_json::from_slice(&out.stdout).unwrap();
                assert!(report.get("errors").is_none(), "{report}");
                let errors = report["verifications"][0]["errors"].as_array().unwrap();
                assert_eq!(errors.len(), 2, "{report}");
                for (error, runtime_binding) in errors.iter().zip(["$row.word", "$steps.prior"]) {
                    assert_eq!(error["stage"], "reference_resolution", "{report}");
                    assert!(
                        error["message"].as_str().unwrap().contains(runtime_binding),
                        "{report}"
                    );
                }
            }
        }
    }
}

#[test]
fn valid_definition_reaches_provisioning_and_steps() {
    let suite = Suite::new();
    suite.write(false, FLOWS, &body(true, VALID));
    let output = suite.cli("run", false, &[]);
    assert!(
        output.status.success(),
        "{}\n{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
    assert!(suite.temp.path().join("provisioned").exists());
    assert!(suite.temp.path().join("stepped").exists());
}

#[test]
fn inherited_flow_defects_identify_the_catalog() {
    for (flows, marker, message, stage) in [
        (
            FLOWS.replace("uses: db/query", "uses: db/unknown"),
            "db/unknown",
            "unknown action `db/unknown`",
            "validation",
        ),
        (
            FLOWS.replace("uses: db/query", "call: unknown"),
            "call:",
            "unknown flow `unknown`",
            "load",
        ),
        (
            format!(
                "{FLOWS}  cleanup:\n    steps: [{{uses: db/query}}]\n    cleanup:\n      - call: echo\n        with: {{text: 12, unused: {{}}, count: 1}}\n"
            ),
            "12,",
            "parameter `text` expects `string`, got `integer`",
            "load",
        ),
        (
            format!(
                "{FLOWS}  forward:\n    params: {{ value: {{ type: integer }} }}\n    steps:\n      - call: echo\n        with: {{text: $params.value, unused: {{}}, count: 1}}\n"
            ),
            "$params.value",
            "parameter `text` expects `string`, got `integer`",
            "load",
        ),
        (
            FLOWS.replace("text: { type: string }", "text: {}"),
            "text:",
            "param `text` is missing `type:`",
            "load",
        ),
        (
            format!("{FLOWS}  cycle:\n    steps: [{{call: cycle}}]\n"),
            "cycle:",
            "forms a cycle",
            "load",
        ),
    ] {
        let suite = Suite::new();
        suite.write(true, &flows, &body(false, VALID));
        suite.assert_diagnostic(
            true,
            &coordinate(&suite.catalog, &flows, marker),
            message,
            stage,
        );
    }
}
