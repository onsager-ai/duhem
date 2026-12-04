//! #87 static-export tests: the output is self-contained, mirrors the
//! API shapes, and every emitted URL is relative to the export root.

mod common;

use duhem_dashboard::{EvidenceReader, export};
use duhem_evidence::{EventPayload, EvidenceWriter, VerdictState, run_started_with_definition};
use serde_json::Value;

#[tokio::test]
async fn export_produces_a_self_contained_tree() {
    let (_tmp, rw, ro) = common::open_stores().await;
    let sha = common::write_passing_run(
        rw.clone(),
        "01J0000000000000000000000A",
        "verifications/create-workspace.yml",
    )
    .await;
    common::write_failing_run(
        rw,
        "01J0000000000000000000000B",
        "verifications/login/duhem.yml",
    )
    .await;

    let out = tempfile::tempdir().unwrap();
    let stats = export(&EvidenceReader::new(ro), out.path()).await.unwrap();
    assert_eq!(stats.runs, 2);
    assert_eq!(stats.checks, 2);
    assert_eq!(stats.artifacts, 1);
    assert!(stats.spa_files >= 1, "SPA bundle (or placeholder) copied");

    // The SPA entry point.
    assert!(out.path().join("index.html").is_file());

    // Runs list snapshots carry runtime lifecycle but never a viewer's
    // connection state.
    let list: Value =
        serde_json::from_slice(&std::fs::read(out.path().join("api/runs.json")).unwrap()).unwrap();
    let rows = list.as_array().unwrap();
    assert_eq!(rows.len(), 2);
    fn assert_static_lifecycle(row: &Value) {
        assert_eq!(row["status"], "finished");
        assert!(row.get("live").is_none());
        assert!(row.get("connection").is_none());
        if let Some(children) = row["children"].as_array() {
            children.iter().for_each(assert_static_lifecycle);
        }
    }
    rows.iter().for_each(assert_static_lifecycle);

    let overview: Value =
        serde_json::from_slice(&std::fs::read(out.path().join("api/overview.json")).unwrap())
            .unwrap();
    assert_eq!(overview["total"], 2);
    assert_eq!(overview["pass"], 1);
    assert_eq!(overview["fail"], 1);
    assert!(out.path().join("api/recent.json").is_file());
    assert!(out.path().join("api/verifications.json").is_file());
    assert!(
        out.path()
            .join("api/verifications/login/recent.json")
            .is_file()
    );

    // Per-run snapshots + the wire-format event stream.
    for run_id in ["01J0000000000000000000000A", "01J0000000000000000000000B"] {
        assert!(out.path().join(format!("api/runs/{run_id}.json")).is_file());
        assert!(
            out.path()
                .join(format!("api/runs/{run_id}/trace.jsonl"))
                .is_file()
        );
        assert!(
            out.path()
                .join(format!("api/runs/{run_id}/checks/AC-1::AC-1.1.json"))
                .is_file()
        );
    }

    // The artifact landed at the #53-decided path with a sniffed
    // extension, and the check JSON points at it relatively.
    let artifact_rel = format!("run/01J0000000000000000000000A/artifact/{sha}.png");
    assert_eq!(
        std::fs::read(out.path().join(&artifact_rel)).unwrap(),
        common::png_bytes()
    );
    let check: Value = serde_json::from_slice(
        &std::fs::read(
            out.path()
                .join("api/runs/01J0000000000000000000000A/checks/AC-1::AC-1.1.json"),
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(check["artifacts"][0]["url"], artifact_rel);
}

#[tokio::test]
async fn export_includes_only_currently_recorded_definition_snapshots() {
    let (_tmp, rw, ro) = common::open_stores().await;
    let included_id = "01J0000000000000000000000D";
    let yaml = "verification: recorded-fixture\ncriteria: []\n";
    let mut writer = EvidenceWriter::begin(
        rw.clone(),
        included_id,
        "verifications/recorded-fixture.yml",
        Default::default(),
    )
    .await
    .unwrap();
    writer
        .append(run_started_with_definition(
            "verifications/recorded-fixture.yml",
            Default::default(),
            Some(yaml.into()),
        ))
        .await
        .unwrap();
    writer
        .append(EventPayload::RunFinished {
            body_verdict: None,
            verdict: Some(VerdictState::Pass),
        })
        .await
        .unwrap();
    writer.finish().await.unwrap();
    let absent_id = "01J0000000000000000000000E";
    common::write_passing_run(rw, absent_id, "verifications/older.yml").await;

    let out = tempfile::tempdir().unwrap();
    export(&EvidenceReader::new(ro), out.path()).await.unwrap();

    let read_detail = |run_id: &str| -> Value {
        let path = out.path().join(format!("api/runs/{run_id}.json"));
        serde_json::from_slice(&std::fs::read(path).unwrap()).unwrap()
    };
    let definition_path = |run_id: &str| out.path().join(format!("api/runs/{run_id}/definition"));
    assert_eq!(read_detail(included_id)["has_definition"], true);
    assert_eq!(
        std::fs::read(definition_path(included_id)).unwrap(),
        yaml.as_bytes()
    );
    assert_eq!(read_detail(absent_id)["has_definition"], false);
    assert!(!definition_path(absent_id).exists());

    let unrelated = out.path().join(format!("api/runs/{included_id}/notes.txt"));
    std::fs::write(&unrelated, "keep this file").unwrap();
    let (_older_tmp, older_rw, older_ro) = common::open_stores().await;
    common::write_passing_run(older_rw, included_id, "verifications/recorded-fixture.yml").await;
    export(&EvidenceReader::new(older_ro), out.path())
        .await
        .unwrap();
    assert_eq!(read_detail(included_id)["has_definition"], false);
    assert!(!definition_path(included_id).exists());
    assert_eq!(
        std::fs::read_to_string(unrelated).unwrap(),
        "keep this file"
    );
}

#[tokio::test]
async fn export_rewrites_replay_media_and_round_trips_metadata() {
    let (_tmp, rw, ro) = common::open_stores().await;
    let (shot, video) = common::write_replay_run(rw, "01J0000000000000000000000R").await;
    let out = tempfile::tempdir().unwrap();
    export(&EvidenceReader::new(ro), out.path()).await.unwrap();
    let check: Value = serde_json::from_slice(
        &std::fs::read(
            out.path()
                .join("api/runs/01J0000000000000000000000R/checks/AC-1::AC-1.1.json"),
        )
        .unwrap(),
    )
    .unwrap();
    let url = check["replay"]["steps"][0]["screenshot"]["url"]
        .as_str()
        .unwrap();
    assert_eq!(
        url,
        format!("run/01J0000000000000000000000R/artifact/{shot}.png")
    );
    assert!(out.path().join(url).is_file());
    assert_eq!(check["replay"]["network"][0]["wait_ms"], 4.0);
    let video_url = check["replay"]["video"]["artifact"]["url"]
        .as_str()
        .unwrap();
    assert_eq!(
        video_url,
        format!("run/01J0000000000000000000000R/artifact/{video}.webm")
    );
    assert!(out.path().join(video_url).is_file());
}

/// A stream whose criterion / check ids carry path separators or `..`
/// must not be able to write outside the export root (PR #88 review).
#[tokio::test]
async fn export_refuses_traversal_shaped_ids() {
    use duhem_evidence::{EventPayload, EvidenceWriter, StepOutcome, VerdictState, run_started};
    use std::collections::BTreeMap;

    let (_tmp, rw, ro) = common::open_stores().await;
    let mut w = EvidenceWriter::begin(
        rw,
        "01J0000000000000000000000E",
        "verifications/evil.yml",
        BTreeMap::new(),
    )
    .await
    .unwrap();
    w.append(run_started("verifications/evil.yml", BTreeMap::new()))
        .await
        .unwrap();
    w.append(EventPayload::StepStarted {
        criterion_id: "../../escape".into(),
        check_id: "../pwn".into(),
        step_index: 0,
        uses: "api/call".into(),
        layer: None,
        flow: None,
        with: BTreeMap::new(),
        group: None,
    })
    .await
    .unwrap();
    w.append(EventPayload::StepFinished {
        step_index: 0,
        outcome: StepOutcome::Ok,
        detail: None,
    })
    .await
    .unwrap();
    w.append(EventPayload::CheckFinished {
        gated_judging_steps: 0,
        check_id: "../pwn".into(),
        criterion_id: Some("../../escape".into()),
        verdict: VerdictState::Pass,
        session_source: None,
        session_digest: None,
    })
    .await
    .unwrap();
    w.append(EventPayload::CriterionFinished {
        criterion_id: "../../escape".into(),
        verdict: VerdictState::Pass,
    })
    .await
    .unwrap();
    w.append(EventPayload::RunFinished {
        body_verdict: None,
        verdict: Some(VerdictState::Pass),
    })
    .await
    .unwrap();
    w.finish().await.unwrap();

    // Export into a subdirectory so an escape would land in a sibling
    // we can observe.
    let outer = tempfile::tempdir().unwrap();
    let out = outer.path().join("site");
    let result = export(&EvidenceReader::new(ro), &out).await;
    assert!(result.is_err(), "traversal-shaped ids must fail the export");
    let stray: Vec<_> = std::fs::read_dir(outer.path())
        .unwrap()
        .flatten()
        .map(|e| e.file_name())
        .filter(|n| n != "site")
        .collect();
    assert!(stray.is_empty(), "files escaped the export root: {stray:?}");
}

/// #87 Test bullet: no absolute URLs anywhere in the exported JSON —
/// the tree must work under any base path.
#[tokio::test]
async fn exported_json_contains_no_absolute_urls() {
    let (_tmp, rw, ro) = common::open_stores().await;
    common::write_passing_run(rw, "01J0000000000000000000000A", "verifications/x.yml").await;
    let out = tempfile::tempdir().unwrap();
    export(&EvidenceReader::new(ro), out.path()).await.unwrap();

    fn walk(dir: &std::path::Path, hits: &mut Vec<String>) {
        for entry in std::fs::read_dir(dir).unwrap().flatten() {
            let path = entry.path();
            if path.is_dir() {
                walk(&path, hits);
            } else if path.extension().is_some_and(|e| e == "json") {
                let json: Value = serde_json::from_slice(&std::fs::read(&path).unwrap()).unwrap();
                check_urls(&json, &path, hits);
            }
        }
    }
    fn check_urls(v: &Value, path: &std::path::Path, hits: &mut Vec<String>) {
        match v {
            Value::Object(map) => {
                if let Some(url) = map.get("url").and_then(|u| u.as_str())
                    && (url.starts_with('/') || url.contains("://"))
                {
                    hits.push(format!("{}: {url}", path.display()));
                }
                map.values().for_each(|v| check_urls(v, path, hits));
            }
            Value::Array(items) => items.iter().for_each(|v| check_urls(v, path, hits)),
            _ => {}
        }
    }

    let mut hits = Vec::new();
    walk(&out.path().join("api"), &mut hits);
    assert!(hits.is_empty(), "absolute URLs in export: {hits:#?}");
}

/// #193: the static export renders the ② history snapshots so the
/// exported tree serves the same views as serve mode.
#[tokio::test]
async fn export_writes_verification_history_snapshots() {
    let (_tmp, rw, ro) = common::open_stores().await;
    common::write_passing_run(
        rw.clone(),
        "01J0000000000000000000000A",
        "verifications/login/duhem.yml",
    )
    .await;
    common::write_failing_run(
        rw,
        "01J0000000000000000000000B",
        "verifications/login/duhem.yml",
    )
    .await;

    let out = tempfile::tempdir().unwrap();
    export(&EvidenceReader::new(ro), out.path()).await.unwrap();

    let history: Value = serde_json::from_slice(
        &std::fs::read(out.path().join("api/verifications/login/history.json")).unwrap(),
    )
    .unwrap();
    assert_eq!(history["runs"].as_array().unwrap().len(), 2);
    assert_eq!(history["criteria"][0]["criterion_id"], "AC-1");
}
