mod common;

use axum::body::Body;
use axum::http::{Request, StatusCode, header};
use chrono::{TimeZone, Utc};
use duhem_dashboard::{EvidenceReader, router};
use duhem_evidence::{
    Event, EventPayload, RunLineage, RunMeta, RunOrigin, RunScope, Store, VerdictState,
};
use http_body_util::BodyExt;
use serde_json::Value;
use tower::ServiceExt;

async fn page(app: &axum::Router, path: &str) -> (StatusCode, Option<String>, Value) {
    let res = app
        .clone()
        .oneshot(Request::get(path).body(Body::empty()).unwrap())
        .await
        .unwrap();
    let status = res.status();
    let next = res.headers().get(header::LINK).map(|value| {
        value
            .to_str()
            .unwrap()
            .strip_prefix('<')
            .unwrap()
            .strip_suffix(">; rel=\"next\"")
            .unwrap()
            .to_string()
    });
    let bytes = res.into_body().collect().await.unwrap().to_bytes();
    (
        status,
        next,
        serde_json::from_slice(&bytes).unwrap_or(Value::Null),
    )
}

#[tokio::test]
async fn pages_tied_roots_before_loading_descendants_and_keeps_scope() {
    let (_tmp, rw, ro) = common::open_stores().await;
    let started_at = Utc.with_ymd_and_hms(2026, 1, 1, 0, 0, 0).unwrap();
    for i in 0..125 {
        rw.begin_run(&RunMeta {
            run_id: format!("run-{i:03}"),
            verification: "checks/login/duhem.yml".into(),
            schema_version: duhem_evidence::SCHEMA_VERSION.into(),
            inputs: Default::default(),
            started_at,
            lineage: RunLineage::default(),
            scope: RunScope {
                target_repo: Some(if i % 2 == 0 { "owner/a" } else { "owner/b" }.into()),
                branch: Some("feature/a+b".into()),
                pr: Some("8".into()),
                ..RunScope::default()
            },
        })
        .await
        .unwrap();
    }
    rw.begin_run(&RunMeta {
        run_id: "child".into(),
        verification: "child.yml".into(),
        schema_version: duhem_evidence::SCHEMA_VERSION.into(),
        inputs: Default::default(),
        started_at,
        lineage: RunLineage {
            parent_run_id: Some("run-124".into()),
            origin: Some(RunOrigin::Invocation),
        },
        scope: RunScope::default(),
    })
    .await
    .unwrap();

    for (id, verdict) in [
        ("run-000", VerdictState::Fail),
        ("run-001", VerdictState::Pass),
        (
            "run-002",
            VerdictState::Inconclusive(duhem_judge::InconclusiveCause::Timeout),
        ),
        ("child", VerdictState::Fail),
    ] {
        rw.append_event(
            id,
            &Event {
                seq: 0,
                ts: started_at,
                session_source: None,
                session_digest: None,
                session: None,
                payload: EventPayload::RunFinished {
                    body_verdict: Some(verdict),
                    verdict: Some(verdict),
                },
            },
        )
        .await
        .unwrap();
    }

    let app = router(EvidenceReader::new(ro));
    let (status, _, first) = page(&app, "/api/runs").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(first.as_array().unwrap().len(), 50);
    assert_eq!(first[0]["run_id"], "run-124");
    assert_eq!(first[0]["run_number"], 125);
    assert_eq!(first[0]["children"][0]["run_id"], "child");

    let mut next =
        Some("/api/runs.json?repo=owner%2Fa&branch=feature%2Fa%2Bb&pr=8&limit=25".to_string());
    let mut ids = Vec::new();
    while let Some(path) = next {
        let (status, link, data) = page(&app, &path).await;
        assert_eq!(status, StatusCode::OK);
        next = link;
        ids.extend(
            data.as_array()
                .unwrap()
                .iter()
                .map(|row| row["run_id"].as_str().unwrap().to_string()),
        );
        assert!(ids.len() <= 63);
    }
    assert_eq!(
        ids,
        (0..125)
            .rev()
            .step_by(2)
            .map(|i| format!("run-{i:03}"))
            .collect::<Vec<_>>()
    );

    let (status, _, overview) = page(&app, "/api/overview.json").await;
    assert_eq!(status, StatusCode::OK, "{overview}");
    assert_eq!(overview["total"], 126);
    assert_eq!(overview["pass"], 1);
    assert_eq!(overview["fail"], 2);
    assert_eq!(overview["inconclusive"], 1);
    assert_eq!(overview["running"], 0);
    assert_eq!(overview["verifications"], 2);
    assert_eq!(overview["failing_verifications"], 1);
    assert_eq!(overview["recent"].as_array().unwrap().len(), 8);
    assert_eq!(overview["trend"].as_array().unwrap().len(), 24);

    let (status, next, filtered) = page(
        &app,
        "/api/runs?limit=1&repo=owner%2Fa&verdict=fail&status=finished",
    )
    .await;
    assert_eq!(status, StatusCode::OK, "{filtered}");
    assert_eq!(filtered[0]["run_id"], "run-124");
    let (status, next, filtered) = page(&app, &next.unwrap()).await;
    assert_eq!(status, StatusCode::OK, "{filtered}");
    assert_eq!(filtered[0]["run_id"], "run-000");
    assert!(next.is_none());

    let (status, _, names) = page(&app, "/api/verifications.json").await;
    assert_eq!(status, StatusCode::OK, "{names}");
    assert_eq!(names[0]["name"], "child");
    assert_eq!(names[0]["runs"], 0);
    assert_eq!(names[1]["name"], "login");
    assert_eq!(names[1]["runs"], 125);

    let (status, _, recent) = page(&app, "/api/verifications/login/recent.json").await;
    assert_eq!(status, StatusCode::OK, "{recent}");
    assert_eq!(recent.as_array().unwrap().len(), 12);
    assert_eq!(recent[0]["run_id"], "run-124");
    assert!(recent[0].get("children").is_none());

    for query in ["limit=0", "limit=101", "cursor=invalid"] {
        assert_eq!(
            page(&app, &format!("/api/runs?{query}")).await.0,
            StatusCode::BAD_REQUEST
        );
    }
}
