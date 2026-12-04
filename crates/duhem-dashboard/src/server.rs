//! Axum router for the dashboard: the #53/#85 JSON API, the #84 live
//! SSE endpoint, and a fallthrough that serves the embedded SPA
//! bundle (#86).
//!
//! Every handler re-queries the evidence store on each request — the
//! MVP's hot-reload posture. Reader routes hold a read-only store
//! handle. Explicit bundle ingest is composed separately by the binary.

use axum::Router;
use axum::body::Body;
use axum::extract::{OriginalUri, Path, Query, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode, Uri, header};
use axum::response::sse::{KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use duhem_evidence::{RunCursor, RunRootFilter, RunTreeFilter};
use rust_embed::RustEmbed;
use serde_json::json;

use crate::live::live_stream;
use crate::reader::{EvidenceReader, ReaderError};

/// The Vite SPA bundle (#86), embedded at compile time. `build.rs`
/// guarantees the folder exists (placeholder index when the SPA
/// hasn't been built).
#[derive(RustEmbed)]
#[folder = "web/dist"]
struct Assets;

pub fn router(reader: EvidenceReader) -> Router {
    Router::new()
        .route("/api/runs", get(list_runs))
        .route("/api/runs.json", get(list_runs))
        .route("/api/overview.json", get(overview))
        .route("/api/recent.json", get(recent_runs))
        .route("/api/verifications.json", get(verification_rollups))
        .route(
            "/api/verifications/{name}/recent.json",
            get(recent_verification_runs),
        )
        .route("/api/runs/{run_id}", get(run_detail))
        .route("/api/runs/{run_id}/checks/{pair}", get(check_detail))
        .route("/api/runs/{run_id}/diff", get(run_diff))
        .route("/api/runs/{run_id}/diff.json", get(run_diff))
        .route("/api/runs/{run_id}/failure", get(failure_envelope))
        .route("/api/runs/{run_id}/failure.json", get(failure_envelope))
        .route("/api/runs/{run_id}/failure/{pair}", get(failing_check))
        .route("/api/runs/{run_id}/trace.jsonl", get(raw_trace))
        .route("/api/runs/{run_id}/definition", get(run_definition))
        .route("/api/runs/{run_id}/definition.yml", get(run_definition))
        .route("/api/runs/{run_id}/artifact/{artifact_id}", get(artifact))
        .route("/api/runs/{run_id}/live", get(live))
        .route(
            "/api/verifications/{name}/history",
            get(verification_history),
        )
        // Static-export twin (the SPA always fetches the `.json`
        // spelling — same rationale as `strip_json_suffix`).
        .route(
            "/api/verifications/{name}/history.json",
            get(verification_history),
        )
        .fallback(get(static_asset))
        .with_state(reader)
}

fn error_response(status: StatusCode, msg: impl Into<String>) -> Response {
    (status, axum::Json(json!({ "error": msg.into() }))).into_response()
}

fn not_found(what: &str) -> Response {
    error_response(StatusCode::NOT_FOUND, format!("{what} not found"))
}

impl IntoResponse for ReaderError {
    fn into_response(self) -> Response {
        let status = match self {
            ReaderError::BadArtifactId(_) => StatusCode::BAD_REQUEST,
            _ => StatusCode::INTERNAL_SERVER_ERROR,
        };
        error_response(status, self.to_string())
    }
}

/// The SPA fetches `.json`-suffixed paths so one fetch layer works
/// against both the live server and a static export (where `api/runs`
/// must be a directory *and* a document — impossible on a plain file
/// host). The server accepts both spellings; the suffix-less paths
/// are the #53 contract, the `.json` twins are the static-export
/// mirror.
fn strip_json_suffix(s: &str) -> &str {
    s.strip_suffix(".json").unwrap_or(s)
}

const DEFAULT_RUN_LIMIT: u32 = 50;
const MAX_RUN_LIMIT: u32 = 100;

#[derive(Default, serde::Deserialize)]
struct RunsQuery {
    repo: Option<String>,
    branch: Option<String>,
    pr: Option<String>,
    limit: Option<u32>,
    cursor: Option<String>,
    verification: Option<String>,
    verdict: Option<String>,
    status: Option<String>,
    from: Option<String>,
    to: Option<String>,
}

async fn list_runs(
    State(reader): State<EvidenceReader>,
    OriginalUri(uri): OriginalUri,
    Query(query): Query<RunsQuery>,
) -> Response {
    let limit = query.limit.unwrap_or(DEFAULT_RUN_LIMIT);
    if !(1..=MAX_RUN_LIMIT).contains(&limit) {
        return error_response(StatusCode::BAD_REQUEST, "limit must be between 1 and 100");
    }
    let cursor = match query
        .cursor
        .as_deref()
        .map(serde_json::from_str::<RunCursor>)
        .transpose()
    {
        Ok(cursor) => cursor,
        Err(_) => return error_response(StatusCode::BAD_REQUEST, "invalid run cursor"),
    };
    let filter = RunRootFilter {
        repo: query.repo,
        branch: query.branch,
        pr: query.pr,
    };
    let facets = RunTreeFilter {
        verification: query.verification.clone(),
        verdicts: query.verdict.as_deref().map_or_else(Vec::new, |value| {
            value.split(',').map(str::to_string).collect()
        }),
        statuses: query.status.as_deref().map_or_else(Vec::new, |value| {
            value.split(',').map(str::to_string).collect()
        }),
        from: query.from.clone(),
        to: query.to.clone(),
    };
    match reader
        .list_page(&filter, &facets, cursor.as_ref(), limit)
        .await
    {
        Ok((list, next)) => {
            let mut response = axum::Json(list).into_response();
            if let Some(next) = next {
                let mut params = vec![format!("limit={limit}")];
                for (key, value) in [
                    ("repo", filter.repo),
                    ("branch", filter.branch),
                    ("pr", filter.pr),
                    ("verification", query.verification),
                    ("verdict", query.verdict),
                    ("status", query.status),
                    ("from", query.from),
                    ("to", query.to),
                ] {
                    if let Some(value) = value {
                        params.push(format!("{key}={}", query_component(&value)));
                    }
                }
                let cursor = serde_json::to_string(&next).expect("run cursor is serializable");
                params.push(format!("cursor={}", query_component(&cursor)));
                let link = format!("<{}?{}>; rel=\"next\"", uri.path(), params.join("&"));
                if let Ok(value) = HeaderValue::from_str(&link) {
                    response.headers_mut().insert(header::LINK, value);
                }
            }
            response
        }
        Err(e) => e.into_response(),
    }
}

fn query_component(value: &str) -> String {
    use std::fmt::Write;

    let mut encoded = String::new();
    for byte in value.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~') {
            encoded.push(char::from(byte));
        } else {
            write!(encoded, "%{byte:02X}").expect("writing to a string succeeds");
        }
    }
    encoded
}

async fn overview(State(reader): State<EvidenceReader>) -> Response {
    match reader.overview().await {
        Ok(overview) => axum::Json(overview).into_response(),
        Err(error) => error.into_response(),
    }
}

async fn recent_runs(State(reader): State<EvidenceReader>) -> Response {
    match reader.recent_runs(None, 8).await {
        Ok(runs) => axum::Json(runs).into_response(),
        Err(error) => error.into_response(),
    }
}

async fn recent_verification_runs(
    State(reader): State<EvidenceReader>,
    Path(name): Path<String>,
) -> Response {
    match reader.recent_runs(Some(&name), 12).await {
        Ok(runs) => axum::Json(runs).into_response(),
        Err(error) => error.into_response(),
    }
}

async fn verification_rollups(State(reader): State<EvidenceReader>) -> Response {
    match reader.verification_rollups().await {
        Ok(rollups) => axum::Json(rollups).into_response(),
        Err(error) => error.into_response(),
    }
}

async fn run_detail(State(reader): State<EvidenceReader>, Path(run_id): Path<String>) -> Response {
    match reader.run_detail(strip_json_suffix(&run_id)).await {
        Ok(Some(detail)) => axum::Json(detail).into_response(),
        Ok(None) => not_found("run"),
        Err(e) => e.into_response(),
    }
}

async fn check_detail(
    State(reader): State<EvidenceReader>,
    Path((run_id, pair)): Path<(String, String)>,
) -> Response {
    let pair = strip_json_suffix(&pair);
    let Some((criterion_id, check_id)) = pair.split_once("::") else {
        return error_response(
            StatusCode::BAD_REQUEST,
            "expected <criterion-id>::<check-id>",
        );
    };
    match reader.check_detail(&run_id, criterion_id, check_id).await {
        Ok(Some(detail)) => axum::Json(detail).into_response(),
        Ok(None) => not_found("check"),
        Err(e) => e.into_response(),
    }
}

/// `GET /api/runs/:run_id/diff` (#211): the run vs its last-pass
/// baseline. `?baseline=<run-id>` pins a specific run instead of
/// auto-resolving.
#[derive(serde::Deserialize)]
struct DiffQuery {
    baseline: Option<String>,
}

async fn run_diff(
    State(reader): State<EvidenceReader>,
    Path(run_id): Path<String>,
    axum::extract::Query(q): axum::extract::Query<DiffQuery>,
) -> Response {
    match reader
        .run_diff(strip_json_suffix(&run_id), q.baseline.as_deref())
        .await
    {
        Ok(Some(diff)) => axum::Json(diff).into_response(),
        Ok(None) => not_found("run"),
        Err(e) => e.into_response(),
    }
}

/// `GET /api/runs/:run_id/failure` (#216): the machine-readable
/// failure envelope for an agent reacting to a `fail`.
async fn failure_envelope(
    State(reader): State<EvidenceReader>,
    Path(run_id): Path<String>,
) -> Response {
    match reader.failure_envelope(strip_json_suffix(&run_id)).await {
        Ok(Some(env)) => axum::Json(env).into_response(),
        Ok(None) => not_found("run"),
        Err(e) => e.into_response(),
    }
}

/// `GET /api/runs/:run_id/failure/:crit::check` — the envelope scoped
/// to one check.
async fn failing_check(
    State(reader): State<EvidenceReader>,
    Path((run_id, pair)): Path<(String, String)>,
) -> Response {
    let run_id = strip_json_suffix(&run_id);
    let pair = strip_json_suffix(&pair);
    let Some((criterion_id, check_id)) = pair.split_once("::") else {
        return error_response(
            StatusCode::BAD_REQUEST,
            "expected <criterion-id>::<check-id>",
        );
    };
    match reader.failing_check(run_id, criterion_id, check_id).await {
        Ok(Some(fc)) => axum::Json(fc).into_response(),
        Ok(None) => not_found("check"),
        Err(e) => e.into_response(),
    }
}

async fn raw_trace(State(reader): State<EvidenceReader>, Path(run_id): Path<String>) -> Response {
    match reader.raw_events_jsonl(&run_id).await {
        Ok(Some(jsonl)) => {
            ([(header::CONTENT_TYPE, "application/x-ndjson")], jsonl).into_response()
        }
        Ok(None) => not_found("run"),
        Err(e) => e.into_response(),
    }
}

/// `GET /api/runs/:run_id/definition` (#302): the recorded VD source
/// snapshot as raw YAML, so a client can show *what was verified*. `404`
/// when the run is unknown or predates the snapshot (the SPA only asks
/// when run detail reports `has_definition`).
async fn run_definition(
    State(reader): State<EvidenceReader>,
    Path(run_id): Path<String>,
) -> Response {
    match reader.run_definition(&run_id).await {
        Ok(Some(yaml)) => (
            [(header::CONTENT_TYPE, "application/x-yaml; charset=utf-8")],
            yaml,
        )
            .into_response(),
        Ok(None) => not_found("definition"),
        Err(e) => e.into_response(),
    }
}

async fn artifact(
    State(reader): State<EvidenceReader>,
    Path((run_id, artifact_id)): Path<(String, String)>,
    headers: HeaderMap,
) -> Response {
    match reader.artifact(&run_id, &artifact_id).await {
        Ok(Some((bytes, mime))) => artifact_response(bytes, mime, headers.get(header::RANGE)),
        Ok(None) => not_found("artifact"),
        Err(e) => e.into_response(),
    }
}

/// Serve content-addressed artifacts with single-byte-range support.
///
/// Screenshots and JSON keep receiving the same full `200` response.
/// Native video controls may additionally request a byte range so a
/// selected replay step can seek into a finalized WebM without loading
/// it through any verdict-bearing path.
fn artifact_response(bytes: Vec<u8>, mime: &'static str, range: Option<&HeaderValue>) -> Response {
    let len = bytes.len();
    match parse_byte_range(range, len) {
        Ok(Some((start, end))) => Response::builder()
            .status(StatusCode::PARTIAL_CONTENT)
            .header(header::CONTENT_TYPE, mime)
            .header(header::ACCEPT_RANGES, "bytes")
            .header(header::CONTENT_RANGE, format!("bytes {start}-{end}/{len}"))
            .header(header::CONTENT_LENGTH, end - start + 1)
            .body(Body::from(bytes[start..=end].to_vec()))
            .expect("valid artifact partial response"),
        Ok(None) => Response::builder()
            .status(StatusCode::OK)
            .header(header::CONTENT_TYPE, mime)
            .header(header::ACCEPT_RANGES, "bytes")
            .header(header::CONTENT_LENGTH, len)
            .body(Body::from(bytes))
            .expect("valid artifact response"),
        Err(()) => Response::builder()
            .status(StatusCode::RANGE_NOT_SATISFIABLE)
            .header(header::ACCEPT_RANGES, "bytes")
            .header(header::CONTENT_RANGE, format!("bytes */{len}"))
            .body(Body::empty())
            .expect("valid artifact range error"),
    }
}

fn parse_byte_range(range: Option<&HeaderValue>, len: usize) -> Result<Option<(usize, usize)>, ()> {
    let Some(range) = range else {
        return Ok(None);
    };
    if len == 0 {
        return Err(());
    }
    let value = range.to_str().map_err(|_| ())?;
    let value = value.strip_prefix("bytes=").ok_or(())?;
    if value.contains(',') {
        return Err(());
    }
    let (start, end) = value.split_once('-').ok_or(())?;
    if start.is_empty() {
        let suffix = end.parse::<usize>().map_err(|_| ())?;
        if suffix == 0 {
            return Err(());
        }
        return Ok(Some((len.saturating_sub(suffix), len - 1)));
    }

    let start = start.parse::<usize>().map_err(|_| ())?;
    if start >= len {
        return Err(());
    }
    let end = if end.is_empty() {
        len - 1
    } else {
        end.parse::<usize>().map_err(|_| ())?.min(len - 1)
    };
    if end < start {
        return Err(());
    }
    Ok(Some((start, end)))
}

/// `GET /api/verifications/:name/history` (#193 ② VD-over-time).
async fn verification_history(
    State(reader): State<EvidenceReader>,
    Path(name): Path<String>,
) -> Response {
    match reader.verification_history(&name).await {
        Ok(Some(history)) => axum::Json(history).into_response(),
        Ok(None) => not_found("verification"),
        Err(e) => e.into_response(),
    }
}

/// `GET /api/runs/:run_id/live` (#84): replay-then-follow SSE over
/// the run's event stream. Available for finished runs too — the
/// stream then replays to `run_finished` and closes immediately,
/// which keeps the client logic mode-free.
async fn live(State(reader): State<EvidenceReader>, Path(run_id): Path<String>) -> Response {
    match reader.store().get_run(&run_id).await {
        Ok(Some(_)) => Sse::new(live_stream(reader.store().clone(), run_id))
            .keep_alive(KeepAlive::new().interval(std::time::Duration::from_secs(15)))
            .into_response(),
        Ok(None) => not_found("run"),
        Err(e) => ReaderError::from(e).into_response(),
    }
}

/// Serve the embedded SPA. Unknown non-`/api` paths fall back to
/// `index.html` so client-side routes deep-link cleanly.
async fn static_asset(uri: Uri) -> Response {
    let path = uri.path().trim_start_matches('/');
    if path.starts_with("api/") {
        return not_found("route");
    }
    let candidate = if path.is_empty() { "index.html" } else { path };
    let (file, name) = match Assets::get(candidate) {
        Some(f) => (f, candidate),
        None => match Assets::get("index.html") {
            Some(f) => (f, "index.html"),
            None => return not_found("asset"),
        },
    };
    (
        [(header::CONTENT_TYPE, mime_for(name))],
        file.data.into_owned(),
    )
        .into_response()
}

fn mime_for(path: &str) -> &'static str {
    match path.rsplit_once('.').map(|(_, ext)| ext) {
        Some("html") => "text/html; charset=utf-8",
        Some("js") => "text/javascript",
        Some("css") => "text/css",
        Some("json") => "application/json",
        Some("svg") => "image/svg+xml",
        Some("png") => "image/png",
        Some("ico") => "image/x-icon",
        Some("map") => "application/json",
        Some("txt") => "text/plain; charset=utf-8",
        Some("woff2") => "font/woff2",
        _ => "application/octet-stream",
    }
}

/// Every embedded SPA asset, for the static exporter (#87). Returns
/// `(relative path, bytes)` pairs.
pub fn spa_assets() -> Vec<(String, Vec<u8>)> {
    Assets::iter()
        .filter_map(|name| Assets::get(&name).map(|f| (name.to_string(), f.data.into_owned())))
        .collect()
}
