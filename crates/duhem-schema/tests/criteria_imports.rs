use std::path::{Path, PathBuf};

use duhem_schema::{Loaded, VerificationDefinition, load, load_for_run, validate};

const SHARED: &str = "criteria:\n  - id: SH\n    description: Shared intent\n    checks:\n      - id: SH.1\n        assertions: ['$inputs.title == \"Alpha\"']\n";
const LOCAL: &str = "  - id: LOCAL\n    description: Local intent\n    checks:\n      - id: LOCAL.1\n        assertions: ['true']\n";

fn write(dir: &Path, relative: &str, contents: &str) -> PathBuf {
    let path = dir.join(relative);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(&path, contents).unwrap();
    path
}

fn leaf(directory: &Path, includes: &str, criteria: &str) -> PathBuf {
    write(
        directory,
        "app/leaf.yml",
        &format!(
            "verification: app\nincludes: {includes}\ninputs:\n  title: {{ type: string }}\ncriteria: {criteria}"
        ),
    )
}

fn direct(path: &Path) -> VerificationDefinition {
    let Loaded::Leaf { definition, .. } = load(path).unwrap() else {
        panic!("expected a verification");
    };
    definition
}

#[test]
fn repository_anchor_order_and_provenance_are_shared_across_loaders() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path();
    write(root, ".git", "gitdir: /unused");
    let shared = write(root, "packs/a.yml", SHARED);
    write(root, "packs/b.yaml", &SHARED.replace("SH", "SH-B"));
    let path = leaf(
        root,
        "[{ criteria: ./packs/a.yml }, { criteria: packs/b.yaml }]",
        &format!("\n{LOCAL}"),
    );
    let manifest = write(
        root,
        "app/duhem.yml",
        "manifest_version: 1\nverifications: [{ path: leaf.yml }]\n",
    );
    let definition = direct(&path);
    validate(&definition).unwrap();
    assert_eq!(
        definition
            .criteria
            .iter()
            .map(|c| c.id.as_str())
            .collect::<Vec<_>>(),
        ["SH", "SH-B", "LOCAL"]
    );
    assert!(definition.includes.is_empty());
    let provenance = definition.definition_provenance().unwrap();
    assert_eq!(provenance.criteria_imports[0].source, "packs/a.yml");
    assert_eq!(provenance.criteria_imports[0].sha256.len(), 64);

    let Loaded::Manifest { leaves, .. } = load(&manifest).unwrap() else {
        panic!("expected manifest");
    };
    assert_eq!(leaves[0].path, path);
    assert_eq!(
        leaves[0].definition.definition_provenance().unwrap(),
        provenance
    );
    let Loaded::Leaf {
        definition: for_run,
        ..
    } = load_for_run(&path).unwrap()
    else {
        panic!("expected a verification");
    };
    assert_eq!(for_run.definition_provenance().unwrap(), provenance);

    std::fs::write(shared, format!("{SHARED}# revision\n")).unwrap();
    let changed = direct(&path);
    assert_eq!(changed.criteria, definition.criteria);
    assert_ne!(
        changed.definition_provenance().unwrap().definition_digest,
        provenance.definition_digest
    );
}

#[test]
fn standalone_and_registered_leaf_use_the_leaf_directory_outside_git() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path();
    let path = leaf(root, "[{ criteria: pack.yml }]", "[]\n");
    write(root, "app/pack.yml", SHARED);
    let manifest = write(
        root,
        "duhem.yml",
        "manifest_version: 1\nverifications: [{ path: app/leaf.yml }]\n",
    );
    assert_eq!(direct(&path).criteria[0].id, "SH");
    let Loaded::Manifest { leaves, .. } = load(&manifest).unwrap() else {
        panic!("expected manifest");
    };
    assert_eq!(leaves[0].definition.criteria[0].id, "SH");
}

#[test]
fn all_loaders_refuse_invalid_import_paths_and_documents() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path();
    let fragment = write(root, "app/pack.yml", SHARED);
    let manifest = write(
        root,
        "duhem.yml",
        "manifest_version: 1\nverifications: [{ path: app/leaf.yml }]\n",
    );
    let check_error = |includes, content, expected: &str| {
        let path = leaf(root, includes, "[]\n");
        std::fs::write(&fragment, content).unwrap();
        for error in [
            load(&path).unwrap_err(),
            load_for_run(&path).unwrap_err(),
            load(&manifest).unwrap_err(),
        ] {
            let message = error.to_string();
            assert!(message.contains(expected), "{message}");
        }
    };
    for (includes, expected) in [
        ("[{ criteria: missing.yml }]", "missing.yml"),
        ("[{ criteria: /pack.yml }]", "is absolute"),
        ("[{ criteria: ../pack.yml }]", "via `..`"),
        (
            "[{ criteria: 'https://example.com/pack.yml' }]",
            "explicit local",
        ),
        ("[{ criteria: '*.yml' }]", "explicit local"),
        ("[{ criteria: 'C:/pack.yml' }]", "explicit local"),
        ("[{ criteria: pack.txt }]", "explicit local"),
        (
            "[{ criteria: pack.yml }, { criteria: ./pack.yml }]",
            "repeated criteria import",
        ),
    ] {
        check_error(includes, SHARED, expected);
    }
    for (source, expected) in [
        ("criteria: []\n", "at least one criterion"),
        ("criteria: [\n", "pack.yml"),
        ("pages: {}\n", "unknown field"),
        ("criteria: []\nincludes: []\n", "unknown field"),
        (
            "criteria: [{ description: missing ID, checks: [] }]\n",
            "missing field `id`",
        ),
        (
            "criteria: [{ id: '', description: empty ID, checks: [] }]\n",
            "criterion id must be nonempty",
        ),
    ] {
        check_error("[{ criteria: pack.yml }]", source, expected);
    }
}

#[cfg(unix)]
#[test]
fn symlink_escapes_and_aliases_of_the_same_file_are_refused() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path();
    let outside = write(root, "outside.yml", SHARED);
    let local = write(root, "app/pack.yml", SHARED);
    std::os::unix::fs::symlink(outside, root.join("app/escape.yml")).unwrap();
    std::os::unix::fs::symlink(local, root.join("app/alias.yml")).unwrap();
    for (includes, expected) in [
        ("[{ criteria: escape.yml }]", "resolves outside"),
        (
            "[{ criteria: pack.yml }, { criteria: alias.yml }]",
            "repeated criteria import",
        ),
    ] {
        let error = load(&leaf(root, includes, "[]\n")).unwrap_err();
        assert!(error.to_string().contains(expected), "{error}");
    }
}

#[test]
fn rejects_colliding_ids_with_both_authored_locations() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path();
    write(root, "app/pack.yml", SHARED);
    for (id, check, expected) in [
        ("SH", "LOCAL.1", "duplicate criterion id"),
        ("LOCAL", "SH.1", "duplicate check id"),
    ] {
        let local = LOCAL
            .replace("LOCAL.1", check)
            .replace("id: LOCAL\n", &format!("id: {id}\n"));
        let path = leaf(root, "[{ criteria: pack.yml }]", &format!("\n{local}"));
        let message = load(&path).unwrap_err().to_string();
        assert!(message.contains(expected), "{message}");
        assert!(
            message.contains("pack.yml:") && message.contains("leaf.yml:"),
            "{message}"
        );
    }
}

#[test]
fn manifest_bindings_resolve_imported_pages_and_flows_before_expansion() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path();
    let path = leaf(root, "[{ criteria: pack.yml }]", "[]\n");
    write(
        root,
        "app/pack.yml",
        r#"
criteria:
  - id: SH
    description: Uses inherited bindings
    checks:
      - id: SH.1
        steps:
          - call: greet
          - uses: ui/assert-element
            with: { locator: $pages.app.title, expected: visible }
"#,
    );
    let manifest = write(
        root,
        "duhem.yml",
        r#"
manifest_version: 1
pages:
  app:
    title: { testid: app-title }
flows:
  greet:
    steps:
      - uses: cli/invoke
        with: { command: 'printf hello' }
verifications: [{ path: app/leaf.yml }]
"#,
    );
    assert!(load(&path).unwrap_err().to_string().contains("pack.yml:"));
    let Loaded::Leaf {
        definition: direct, ..
    } = load_for_run(&path).unwrap()
    else {
        panic!("expected leaf");
    };
    let Loaded::Manifest { leaves, .. } = load(&manifest).unwrap() else {
        panic!("expected manifest");
    };
    let registered = &leaves[0].definition;
    assert_eq!(
        registered.definition_provenance(),
        direct.definition_provenance()
    );
    assert_eq!(
        registered.criteria[0].checks[0].steps[0].uses.as_deref(),
        Some("cli/invoke")
    );
    validate(registered).unwrap();
}

#[test]
fn undeclared_fragment_binding_reports_its_authored_file_and_line() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path();
    let path = leaf(root, "[{ criteria: pack.yml }]", "[]\n");
    let fragment = write(
        root,
        "app/pack.yml",
        &SHARED.replace("$inputs.title", "$inputs.absent"),
    );
    let errors = validate(&direct(&path)).unwrap_err();
    let error = errors
        .iter()
        .find(|error| error.to_string().contains("undeclared input"))
        .unwrap();
    assert_eq!(error.source_path(), Some(fragment.as_path()));
    assert_eq!(error.location().unwrap().line, 6);
}
