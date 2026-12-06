//! Real browser coverage for #580 S4: `ui/extract` `field: rect` and `style:`.
use std::{collections::BTreeMap, sync::Arc};

use axum::{Router, extract::Path, response::Html, routing::get};
use duhem_actions::{Action, ActionCtx, Extract, Navigate, RunBrowser};
use duhem_evidence::{EventPayload, SqliteStore, Trace};
use duhem_judge::VerdictState;
use duhem_runtime::Engine;
use duhem_schema::VerificationDefinition;
use serde_json::json;
use tokio::{net::TcpListener, task::JoinHandle};

const EXAMPLE: &str = include_str!("../../../verifications/geometry-example/duhem.yml");
const PAGE: &str = r#"<!doctype html><html><body style="margin:0">
<div data-testid="wide" style="display:block;width:200px;height:50px;margin-left:10px;background:#111"></div>
<div data-testid="narrow" style="display:block;width:80px;height:30px;background:#f00"></div>
<iframe data-testid="report-frame" src="/inner" style="margin-left:120px;margin-top:100px;border:0;width:300px;height:200px"></iframe>
</body></html>"#;
const INNER: &str = r#"<!doctype html><html><body style="margin:0">
<div data-testid="box" style="position:absolute;left:30px;top:20px;width:50px;height:40px;background:rgb(0,128,0)"></div>
</body></html>"#;

async fn serve() -> (String, JoinHandle<()>) {
    let app = Router::new()
        .route("/", get(|| async { Html(PAGE) }))
        .route("/inner", get(|| async { Html(INNER) }))
        .route("/label/{case}", get(label_fixture));
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let url = format!("http://{}/", listener.local_addr().unwrap());
    let server = tokio::spawn(async move {
        axum::serve(listener, app).await.unwrap();
    });
    (url, server)
}

#[tokio::test]
#[ignore = "requires Chromium"]
async fn worked_vd_executes_rect_and_style_with_controls() {
    let (url, server) = serve().await;
    let def = VerificationDefinition::from_yaml_str(EXAMPLE).unwrap();
    let browser = RunBrowser::launch(false).await.unwrap();
    let tmp = tempfile::tempdir().unwrap();
    let store = Arc::new(SqliteStore::open(tmp.path().join("runs.db")).await.unwrap());
    let mut engine = Engine::new().with_browser(browser).with_store(store);
    let outcome = engine
        .run_with_metadata(&def, BTreeMap::from([("fixture_url".into(), json!(url))]))
        .await
        .unwrap();
    server.abort();
    assert_eq!(
        outcome.verdict.state,
        VerdictState::Pass,
        "{:?}",
        outcome.verdict
    );
}

#[tokio::test]
#[ignore = "requires Chromium"]
async fn frame_rect_is_frame_relative_and_page_rect_is_not() {
    let (url, server) = serve().await;
    let browser = RunBrowser::launch(false).await.unwrap();
    let check = browser.open_check().await.unwrap();
    let ctx = ActionCtx {
        page: Some(&check.page),
        step_index: 0,
        step_boundaries: &std::collections::BTreeMap::new(),
        session: None,
    };
    Navigate
        .invoke(&ctx, &serde_yml::from_str(&format!("url: {url}")).unwrap())
        .await
        .unwrap();
    let frame = Extract
        .invoke(
            &ctx,
            &serde_yml::from_str(
                "locator: { frame: { testid: report-frame }, testid: box }\nfield: rect",
            )
            .unwrap(),
        )
        .await
        .unwrap();
    let rect = frame.outputs.get("value").unwrap();
    assert_eq!(rect["x"], json!(30));
    assert_eq!(rect["y"], json!(20));
    let iframe = Extract
        .invoke(
            &ctx,
            &serde_yml::from_str("locator: { testid: report-frame }\nfield: rect").unwrap(),
        )
        .await
        .unwrap();
    let rect = iframe.outputs.get("value").unwrap();
    assert_eq!(rect["x"], json!(120));
    server.abort();
}

const TEXT_EXAMPLE: &str = include_str!("../../../verifications/text-geometry-example/duhem.yml");

async fn label_fixture(Path(case): Path<String>) -> Html<String> {
    let (x, ancestor, label_style, text) = match case.as_str() {
        "first" => (10, "", "", "Ho<span>me</span>"),
        "within" => (11, "", "", "Ho<span>me</span>"),
        "shifted" => (12, "", "", "Ho<span>me</span>"),
        "wrapped" => (11, "", "", "Ho<br>me"),
        "transparent" => (11, "opacity:0", "", "Home"),
        "hidden" => (11, "visibility:hidden", "", "Home"),
        "clipped" => (11, "width:12px;overflow:hidden", "", "Home"),
        "ellipsis" => (
            11,
            "",
            "width:25px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis",
            "Home",
        ),
        "clamp" => (
            11,
            "",
            "display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden",
            "Home<br>more",
        ),
        "empty" => (11, "", "", ""),
        "whitespace" => (11, "", "", "   "),
        "wrong" => (11, "", "", "Away"),
        "unsupported" => (11, "", "transform:rotate(5deg)", "Home"),
        "viewport" => (11, "", "margin-top:-100px", "Home"),
        _ => unreachable!(),
    };
    let frame = if case == "first" {
        ""
    } else {
        r#"<iframe data-testid="label-frame" src="/label/first"
              style="margin-left:100px;width:300px;height:150px;border:0"></iframe>"#
    };
    Html(format!(
        r#"<!doctype html><html><body style="margin:0;font:20px monospace">
<div data-testid="nav-ready">Navigation ready</div>
<div style="margin-left:{x}px;{ancestor}">
<div data-testid="nav-label" class="item" role="button" aria-label="Home" style="{label_style}">{text}</div>
</div>
<div class="item">Second</div>
{frame}
</body></html>"#
    ))
}

#[tokio::test]
#[ignore = "requires Chromium"]
async fn worked_text_geometry_vd_rejects_independent_browser_controls() {
    let (url, server) = serve().await;
    let def = VerificationDefinition::from_yaml_str(TEXT_EXAMPLE).unwrap();
    let browser = RunBrowser::launch(false).await.unwrap();
    let tmp = tempfile::tempdir().unwrap();
    let store = Arc::new(SqliteStore::open(tmp.path().join("runs.db")).await.unwrap());
    let mut engine = Engine::new()
        .with_browser(browser)
        .with_store(store.clone());
    let cases = [
        ("within", None),
        ("shifted", Some("$runtime.within")),
        ("wrapped", Some(".line_count")),
        ("transparent", Some(".fully_visible")),
        ("hidden", Some(".fully_visible")),
        ("clipped", Some(".fully_visible")),
        ("ellipsis", Some(".fully_visible")),
        ("clamp", Some(".fully_visible")),
        ("empty", Some(".fully_visible")),
        ("whitespace", Some(".fully_visible")),
        ("wrong", Some(".text")),
        ("unsupported", Some(".fully_visible")),
        ("viewport", Some(".fully_visible")),
    ];
    for (case, failed) in cases {
        let outcome = engine
            .run_with_metadata(
                &def,
                BTreeMap::from([
                    ("first".into(), json!(format!("{url}label/first"))),
                    ("second".into(), json!(format!("{url}label/{case}"))),
                ]),
            )
            .await
            .unwrap();
        if let Some(expected) = failed {
            assert_eq!(outcome.verdict.state, VerdictState::Fail, "{case}");
            let failures = &outcome.failures[0].assertions;
            assert!(
                failures
                    .iter()
                    .any(|assertion| assertion.expr.contains(expected)),
                "{case}: {failures:?}"
            );
            if matches!(case, "wrong" | "shifted") {
                assert_eq!(failures.len(), 1, "{case}: {failures:?}");
            }
        } else {
            assert_eq!(
                outcome.verdict.state,
                VerdictState::Pass,
                "{case}: {:?}",
                outcome.failures
            );
        }

        if case == "shifted" {
            let trace = Trace::from_store(store.as_ref(), &outcome.run_id)
                .await
                .unwrap();
            let operands = trace
                .events()
                .iter()
                .find_map(|event| match &event.payload {
                    EventPayload::AssertionEvaluated {
                        state: VerdictState::Fail,
                        operands,
                        ..
                    } => operands.as_ref(),
                    _ => None,
                })
                .unwrap();
            let call =
                "$runtime.within($steps.first.outputs.value.x, $steps.second.outputs.value.x, 1)";
            assert_eq!(operands[&format!("{call}.actual")].as_f64(), Some(10.0));
            assert_eq!(operands[&format!("{call}.expected")].as_f64(), Some(12.0));
            assert_eq!(operands[&format!("{call}.tolerance")], json!(1));
        }
    }
    server.abort();
}

#[tokio::test]
#[ignore = "requires Chromium"]
async fn text_geometry_preserves_dom_order_and_frame_coordinates() {
    let (url, server) = serve().await;
    let browser = RunBrowser::launch(false).await.unwrap();
    let check = browser.open_check().await.unwrap();
    let ctx = ActionCtx {
        page: Some(&check.page),
        step_index: 0,
        step_boundaries: &BTreeMap::new(),
        session: None,
    };
    Navigate
        .invoke(
            &ctx,
            &serde_yml::from_str(&format!("url: {url}label/within")).unwrap(),
        )
        .await
        .unwrap();
    let ordered = Extract
        .invoke(
            &ctx,
            &serde_yml::from_str("locator: { css: .item }\nfield: text_geometry\nall: true")
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(ordered.outputs["found"], json!(true));
    assert_eq!(ordered.outputs["count"], json!(2));
    let labels = &ordered.outputs["values"];
    assert_eq!(labels[0]["text"], json!("Home"));
    assert_eq!(labels[0]["line_count"], json!(1));
    assert_eq!(labels[0]["fragments"].as_array().unwrap().len(), 2);
    assert_eq!(labels[0]["fragments"][0]["x"].as_f64(), Some(11.0));
    assert_eq!(labels[1]["text"], json!("Second"));
    let frame = Extract
        .invoke(
            &ctx,
            &serde_yml::from_str(
                "locator: { frame: { testid: label-frame }, testid: nav-label }\nfield: text_geometry",
            )
            .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(
        frame.outputs["value"]["fragments"][0]["x"].as_f64(),
        Some(10.0)
    );
    assert_eq!(frame.outputs["value"]["fully_visible"], json!(true));
    server.abort();
}
