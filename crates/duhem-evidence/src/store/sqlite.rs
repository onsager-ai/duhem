//! `SqliteStore` — the local `Store` implementation (#189).
//!
//! One SQLite database per working copy (see `location.rs`), WAL
//! mode, sqlx migrations applied on writable open. The dashboard uses
//! [`SqliteStore::open_read_only`], which maps to SQLite's `mode=ro`
//! — the read-only-lens invariant is enforced by the connection, not
//! by discipline. Append-only is enforced by triggers in the
//! migration, not here.

use std::path::{Path, PathBuf};

use async_trait::async_trait;
use chrono::{DateTime, Utc};
use sha2::{Digest, Sha256};
use sqlx::sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions};
use sqlx::{Pool, QueryBuilder, Row, Sqlite};

use crate::event::{Event, EventPayload, RunOrigin, RunStatus};
use crate::writer::Sha256Hex;

use super::{
    CriterionHistoryEntry, ProjectSummary, RunCursor, RunLineage, RunMeta, RunRecord,
    RunRootFilter, RunScope, Span, Store, StoreError, TargetStatus, derive_run_status,
    is_valid_sha256_hex, parse_verdict, verdict_token, verification_key, verification_name,
};

mod dashboard;

use super::{RunDisplayState, RunOverviewCounts, RunTreeFilter, VerificationRollup};

/// RFC 3339 with exactly millisecond precision — the same shape the
/// trace wire format pins (`event::ts_ms`).
fn fmt_ts(dt: &DateTime<Utc>) -> String {
    dt.format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string()
}

fn parse_ts(s: &str) -> Result<DateTime<Utc>, StoreError> {
    DateTime::parse_from_rfc3339(s)
        .map(|dt| dt.with_timezone(&Utc))
        .map_err(|_| StoreError::BadVerdict(format!("bad timestamp {s:?}")))
}

pub struct SqliteStore {
    pool: Pool<Sqlite>,
    db_path: PathBuf,
    read_only: bool,
}

impl SqliteStore {
    /// Open (creating and migrating if needed) the store at `db_path`.
    /// This is the writable handle — the runtime's.
    pub async fn open(db_path: impl AsRef<Path>) -> Result<Self, StoreError> {
        let db_path = db_path.as_ref().to_path_buf();
        if let Some(parent) = db_path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        let opts = SqliteConnectOptions::new()
            .filename(&db_path)
            .create_if_missing(true)
            .journal_mode(SqliteJournalMode::Wal)
            .foreign_keys(true)
            .busy_timeout(std::time::Duration::from_secs(10));
        let pool = SqlitePoolOptions::new()
            .max_connections(4)
            .connect_with(opts)
            .await?;
        sqlx::migrate!("./migrations").run(&pool).await?;
        Ok(Self {
            pool,
            db_path,
            read_only: false,
        })
    }

    /// Open an existing store read-only — the dashboard's handle.
    /// SQLite `mode=ro`: any write through this handle fails at the
    /// connection level. Never creates or migrates.
    pub async fn open_read_only(db_path: impl AsRef<Path>) -> Result<Self, StoreError> {
        let db_path = db_path.as_ref().to_path_buf();
        if !db_path.exists() {
            return Err(StoreError::NotFound(db_path));
        }
        let opts = SqliteConnectOptions::new()
            .filename(&db_path)
            .read_only(true)
            .journal_mode(SqliteJournalMode::Wal)
            .busy_timeout(std::time::Duration::from_secs(10));
        let pool = SqlitePoolOptions::new()
            .max_connections(4)
            .connect_with(opts)
            .await?;
        Ok(Self {
            pool,
            db_path,
            read_only: true,
        })
    }

    async fn legacy_verification_names(&self) -> Result<String, StoreError> {
        // Pre-scoping databases contain runs without a verification dimension.
        // Resolve each distinct legacy path with the same rule as the writer.
        let paths: Vec<String> = sqlx::query_scalar(
            "SELECT DISTINCT verification FROM runs WHERE verification_id IS NULL",
        )
        .fetch_all(&self.pool)
        .await?;
        let names: Vec<_> = paths
            .iter()
            .map(|path| (path, verification_name(path)))
            .collect();
        Ok(serde_json::to_string(&names)?)
    }

    pub fn db_path(&self) -> &Path {
        &self.db_path
    }

    pub fn is_read_only(&self) -> bool {
        self.read_only
    }

    /// Escape hatch for tests and #190's scoped queries.
    pub fn pool(&self) -> &Pool<Sqlite> {
        &self.pool
    }
}

fn row_to_run_record(row: &sqlx::sqlite::SqliteRow) -> Result<RunRecord, StoreError> {
    let inputs_json: String = row.get("inputs");
    let verdict: Option<String> = row.get("verdict");
    let terminal_status: Option<String> = row.get("terminal_status");
    let finished_at: Option<String> = row.get("terminal_at");
    let duration_ms: Option<i64> = row.get("duration_ms");
    let last_heartbeat_at = parse_ts(row.get("last_heartbeat_at"))?;
    let terminal = terminal_status
        .as_deref()
        .map(parse_run_status)
        .transpose()?;
    Ok(RunRecord {
        run_id: row.get("run_id"),
        verification: row.get("verification"),
        schema_version: row.get("schema_version"),
        inputs: serde_json::from_str(&inputs_json)?,
        started_at: parse_ts(row.get("started_at"))?,
        status: if terminal.is_none() && row.get::<bool, _>("logical_parent") {
            RunStatus::Pending
        } else {
            derive_run_status(terminal, last_heartbeat_at, Utc::now())
        },
        verdict: verdict.as_deref().map(parse_verdict).transpose()?,
        finished_at: finished_at.as_deref().map(parse_ts).transpose()?,
        duration_ms: duration_ms.map(|d| d as u64),
        last_heartbeat_at,
        received_at: row
            .get::<Option<String>, _>("received_at")
            .as_deref()
            .map(parse_ts)
            .transpose()?,
        lineage: RunLineage {
            parent_run_id: row.get("parent_run_id"),
            origin: row
                .get::<Option<String>, _>("origin")
                .as_deref()
                .map(parse_run_origin)
                .transpose()?,
        },
        scope: RunScope {
            project_id: row.get("project_id"),
            verifier_repo: row.get("verifier_repo"),
            verifier_sha: row.get("verifier_sha"),
            target_repo: row.get("target_repo"),
            target_sha: row.get("target_sha"),
            branch: row.get("branch"),
            pr: row.get("pr"),
            ci_url: row.get("ci_url"),
        },
    })
}

const RUN_SELECT: &str = "SELECT r.run_id, r.verification, r.schema_version, r.inputs, \
     r.started_at, r.parent_run_id, CASE WHEN r.shard_origin = 1 THEN 'shard' ELSE r.origin END AS origin, r.project_id, r.verifier_repo, r.verifier_sha, \
     r.target_repo, r.target_sha, r.branch, r.pr, r.ci_url, v.verdict, t.status AS terminal_status, t.terminal_at, t.duration_ms, \
     (SELECT MAX(b.received_at) FROM bundle_receipts b WHERE b.run_id = r.run_id) AS received_at, \
     EXISTS(SELECT 1 FROM runs c WHERE c.parent_run_id = r.run_id AND c.shard_origin = 1) AS logical_parent, \
     COALESCE((SELECT MAX(e.ts) FROM events e WHERE e.run_id = r.run_id \
       AND e.kind = 'run_heartbeat'), r.started_at) AS last_heartbeat_at \
     FROM runs r LEFT JOIN run_verdicts v ON v.run_id = r.run_id \
     LEFT JOIN run_terminals t ON t.run_id = r.run_id";

fn parse_run_status(token: &str) -> Result<RunStatus, StoreError> {
    match token {
        "finished" => Ok(RunStatus::Finished),
        "aborted" => Ok(RunStatus::Aborted),
        other => Err(StoreError::BadRunStatus(other.to_string())),
    }
}

fn parse_run_origin(token: &str) -> Result<RunOrigin, StoreError> {
    match token {
        "suite" => Ok(RunOrigin::Suite),
        "invocation" => Ok(RunOrigin::Invocation),
        "shard" => Ok(RunOrigin::Shard),
        other => Err(StoreError::BadRunOrigin(other.to_string())),
    }
}

fn run_origin_token(origin: RunOrigin) -> &'static str {
    match origin {
        RunOrigin::Suite => "suite",
        RunOrigin::Invocation => "invocation",
        // The additive column bypasses the legacy origin CHECK without
        // rebuilding the append-only runs table and all its foreign keys.
        RunOrigin::Shard => "suite",
    }
}

fn root_scope<'a>(
    query: &mut QueryBuilder<'a, Sqlite>,
    filter: &'a RunRootFilter,
    before: Option<&'a RunCursor>,
) {
    for (column, value) in [
        ("target_repo", &filter.repo),
        ("branch", &filter.branch),
        ("pr", &filter.pr),
    ] {
        if let Some(value) = value {
            query
                .push(" AND ")
                .push(column)
                .push(" = ")
                .push_bind(value);
        }
    }
    if let Some((started_at, run_id)) = before {
        query
            .push(" AND (started_at, run_id) < (")
            .push_bind(fmt_ts(started_at))
            .push(", ")
            .push_bind(run_id)
            .push(")");
    }
}

async fn fetch_root_page(
    store: &SqliteStore,
    mut query: QueryBuilder<'_, Sqlite>,
    limit: u32,
) -> Result<Vec<RunCursor>, StoreError> {
    let rows: Vec<(String, String)> = query
        .push(" ORDER BY r.started_at DESC, r.run_id DESC LIMIT ")
        .push_bind(limit)
        .build_query_as()
        .fetch_all(&store.pool)
        .await?;
    rows.into_iter()
        .map(|(started_at, id)| Ok((parse_ts(&started_at)?, id)))
        .collect()
}

#[async_trait]
impl Store for SqliteStore {
    async fn begin_run(&self, meta: &RunMeta) -> Result<(), StoreError> {
        let mut tx = self.pool.begin().await?;
        begin_run(&mut tx, meta).await?;
        tx.commit().await?;
        Ok(())
    }

    async fn append_event(&self, run_id: &str, event: &Event) -> Result<(), StoreError> {
        let mut tx = self.pool.begin().await?;
        append_event(&mut tx, run_id, event).await?;
        tx.commit().await?;
        Ok(())
    }

    async fn put_blob(&self, bytes: &[u8]) -> Result<Sha256Hex, StoreError> {
        let mut hasher = Sha256::new();
        hasher.update(bytes);
        let sha = hex::encode(hasher.finalize());
        // Content-addressed: same bytes → same row. OR IGNORE makes
        // re-puts idempotent without ever updating.
        sqlx::query("INSERT OR IGNORE INTO artifacts (sha256, size, bytes) VALUES (?, ?, ?)")
            .bind(&sha)
            .bind(bytes.len() as i64)
            .bind(bytes)
            .execute(&self.pool)
            .await?;
        Ok(Sha256Hex(sha))
    }

    async fn get_run(&self, run_id: &str) -> Result<Option<RunRecord>, StoreError> {
        let row = sqlx::query(&format!("{RUN_SELECT} WHERE r.run_id = ?"))
            .bind(run_id)
            .fetch_optional(&self.pool)
            .await?;
        row.as_ref().map(row_to_run_record).transpose()
    }

    async fn list_runs(&self) -> Result<Vec<RunRecord>, StoreError> {
        let rows = sqlx::query(&format!(
            "{RUN_SELECT} ORDER BY r.started_at DESC, r.run_id DESC"
        ))
        .fetch_all(&self.pool)
        .await?;
        rows.iter().map(row_to_run_record).collect()
    }

    async fn run_root_page(
        &self,
        filter: &RunRootFilter,
        before: Option<&RunCursor>,
        limit: u32,
    ) -> Result<Vec<RunCursor>, StoreError> {
        let mut query = QueryBuilder::new(
            "SELECT r.started_at, r.run_id FROM runs r WHERE r.parent_run_id IS NULL",
        );
        root_scope(&mut query, filter, before);
        fetch_root_page(self, query, limit).await
    }

    async fn run_trees(&self, roots: &[String]) -> Result<Vec<RunRecord>, StoreError> {
        let rows = sqlx::query(&format!(
            "WITH RECURSIVE tree(run_id) AS (
                SELECT value FROM json_each(?)
                UNION
                SELECT child.run_id FROM tree JOIN runs child ON child.parent_run_id = tree.run_id
             )
             {RUN_SELECT} JOIN tree ON tree.run_id = r.run_id
             ORDER BY r.started_at DESC, r.run_id DESC"
        ))
        .bind(serde_json::to_string(roots)?)
        .fetch_all(&self.pool)
        .await?;
        rows.iter().map(row_to_run_record).collect()
    }

    async fn run_numbers(&self, records: &[RunRecord]) -> Result<Vec<u32>, StoreError> {
        if records.is_empty() {
            return Ok(Vec::new());
        }
        let legacy = self.legacy_verification_names().await?;
        let positions: Vec<_> = records
            .iter()
            .map(|record| {
                (
                    verification_name(&record.verification),
                    fmt_ts(&record.started_at),
                    &record.run_id,
                )
            })
            .collect();
        let numbers: Vec<u32> = sqlx::query_scalar(
            "WITH legacy AS (
                 SELECT json_extract(value, '$[0]') AS path, json_extract(value, '$[1]') AS name
                 FROM json_each(?)
             )
             SELECT
                 (SELECT COUNT(*) FROM verifications v JOIN runs r USING (verification_id)
                  WHERE v.name = json_extract(p.value, '$[0]')
                    AND (r.started_at, r.run_id) <= (json_extract(p.value, '$[1]'), json_extract(p.value, '$[2]')))
                 +
                 (SELECT COUNT(*) FROM legacy l JOIN runs r ON r.verification = l.path
                  WHERE r.verification_id IS NULL AND l.name = json_extract(p.value, '$[0]')
                    AND (r.started_at, r.run_id) <= (json_extract(p.value, '$[1]'), json_extract(p.value, '$[2]')))
             FROM json_each(?) p ORDER BY p.key",
        )
        .bind(legacy)
        .bind(serde_json::to_string(&positions)?)
        .fetch_all(&self.pool)
        .await?;
        Ok(numbers)
    }

    async fn filtered_run_roots(
        &self,
        scope: &RunRootFilter,
        filter: &RunTreeFilter,
        before: Option<&RunCursor>,
        limit: u32,
        overrides: &[RunDisplayState],
    ) -> Result<Vec<RunCursor>, StoreError> {
        dashboard::filtered_run_roots(self, scope, filter, before, limit, overrides).await
    }

    async fn distributed_roots(&self) -> Result<Vec<String>, StoreError> {
        Ok(sqlx::query_scalar(
            "SELECT DISTINCT root.run_id FROM runs shard
             JOIN runs root ON root.run_id = shard.parent_run_id
             WHERE shard.shard_origin = 1 AND root.parent_run_id IS NULL",
        )
        .fetch_all(&self.pool)
        .await?)
    }

    async fn run_overview_counts(
        &self,
        overrides: &[RunDisplayState],
    ) -> Result<RunOverviewCounts, StoreError> {
        dashboard::run_overview_counts(self, overrides).await
    }

    async fn verification_rollups(
        &self,
        overrides: &[RunDisplayState],
    ) -> Result<Vec<VerificationRollup>, StoreError> {
        dashboard::verification_rollups(self, overrides).await
    }

    async fn recent_run_ids(
        &self,
        verification: Option<&str>,
        limit: u32,
    ) -> Result<Vec<String>, StoreError> {
        dashboard::recent_run_ids(self, verification, limit).await
    }

    async fn run_events(&self, run_id: &str) -> Result<Vec<Event>, StoreError> {
        self.events_after(run_id, -1).await
    }

    async fn run_events_of_kind(&self, run_id: &str, kind: &str) -> Result<Vec<Event>, StoreError> {
        let lines: Vec<String> = sqlx::query_scalar(
            "SELECT payload FROM events WHERE run_id = ? AND kind = ? ORDER BY seq",
        )
        .bind(run_id)
        .bind(kind)
        .fetch_all(&self.pool)
        .await?;
        lines
            .iter()
            .map(|line| serde_json::from_str(line).map_err(StoreError::from))
            .collect()
    }

    async fn events_after(&self, run_id: &str, after: i64) -> Result<Vec<Event>, StoreError> {
        let lines: Vec<String> = sqlx::query_scalar(
            "SELECT payload FROM events WHERE run_id = ? AND seq > ? ORDER BY seq",
        )
        .bind(run_id)
        .bind(after)
        .fetch_all(&self.pool)
        .await?;
        lines
            .iter()
            .map(|l| serde_json::from_str::<Event>(l).map_err(StoreError::from))
            .collect()
    }

    async fn get_blob(&self, sha256: &str) -> Result<Option<Vec<u8>>, StoreError> {
        if !is_valid_sha256_hex(sha256) {
            return Err(StoreError::BadBlobDigest(sha256.to_string()));
        }
        let bytes: Option<Vec<u8>> =
            sqlx::query_scalar("SELECT bytes FROM artifacts WHERE sha256 = ?")
                .bind(sha256)
                .fetch_optional(&self.pool)
                .await?;
        Ok(bytes)
    }

    async fn portfolio(&self) -> Result<Vec<ProjectSummary>, StoreError> {
        // Latest run per project via a correlated pick on
        // (started_at, run_id) — ULIDs tie-break identically-stamped
        // rows chronologically.
        let rows = sqlx::query(
            "SELECT r.project_id, COUNT(*) AS run_count, \
             COUNT(DISTINCT r.verification_id) AS verification_count, \
             l.run_id AS latest_run_id, l.started_at AS latest_started_at, \
             lv.verdict AS latest_verdict \
             FROM runs r \
             LEFT JOIN runs l ON l.run_id = ( \
                 SELECT r2.run_id FROM runs r2 \
                 WHERE r2.project_id IS r.project_id \
                 ORDER BY r2.started_at DESC, r2.run_id DESC LIMIT 1) \
             LEFT JOIN run_verdicts lv ON lv.run_id = l.run_id \
             GROUP BY r.project_id \
             ORDER BY (r.project_id IS NULL), MAX(r.started_at) DESC",
        )
        .fetch_all(&self.pool)
        .await?;
        rows.iter()
            .map(|row| {
                let latest_started_at: Option<String> = row.get("latest_started_at");
                let latest_verdict: Option<String> = row.get("latest_verdict");
                Ok(ProjectSummary {
                    project_id: row.get("project_id"),
                    run_count: row.get::<i64, _>("run_count") as u64,
                    verification_count: row.get::<i64, _>("verification_count") as u64,
                    latest_run_id: row.get("latest_run_id"),
                    latest_started_at: latest_started_at.as_deref().map(parse_ts).transpose()?,
                    latest_verdict: latest_verdict.as_deref().map(parse_verdict).transpose()?,
                })
            })
            .collect()
    }

    async fn verification_history(&self, name: &str) -> Result<Vec<RunRecord>, StoreError> {
        let rows = sqlx::query(&format!(
            "{RUN_SELECT} JOIN verifications vf ON vf.verification_id = r.verification_id \
             WHERE vf.name = ? ORDER BY r.started_at DESC, r.run_id DESC"
        ))
        .bind(name)
        .fetch_all(&self.pool)
        .await?;
        rows.iter().map(row_to_run_record).collect()
    }

    async fn criterion_history(
        &self,
        name: &str,
    ) -> Result<Vec<CriterionHistoryEntry>, StoreError> {
        let rows = sqlx::query(
            "SELECT c.run_id, r.started_at, c.criterion_id, c.verdict \
             FROM criteria c \
             JOIN runs r ON r.run_id = c.run_id \
             JOIN verifications vf ON vf.verification_id = r.verification_id \
             WHERE vf.name = ? \
             ORDER BY r.started_at DESC, r.run_id DESC, c.criterion_id",
        )
        .bind(name)
        .fetch_all(&self.pool)
        .await?;
        rows.iter()
            .map(|row| {
                Ok(CriterionHistoryEntry {
                    run_id: row.get("run_id"),
                    started_at: parse_ts(row.get("started_at"))?,
                    criterion_id: row.get("criterion_id"),
                    verdict: parse_verdict(row.get("verdict"))?,
                })
            })
            .collect()
    }

    async fn target_status(
        &self,
        target_repo: &str,
        target_sha: &str,
    ) -> Result<Option<TargetStatus>, StoreError> {
        let row = sqlx::query(
            "SELECT r.run_id, v.verdict FROM runs r \
             LEFT JOIN run_verdicts v ON v.run_id = r.run_id \
             WHERE r.target_repo = ? AND r.target_sha = ? \
             ORDER BY r.started_at DESC, r.run_id DESC LIMIT 1",
        )
        .bind(target_repo)
        .bind(target_sha)
        .fetch_optional(&self.pool)
        .await?;
        let Some(row) = row else {
            return Ok(None);
        };
        let verdict: Option<String> = row.get("verdict");
        let latest_verdict = verdict.as_deref().map(parse_verdict).transpose()?;
        Ok(Some(TargetStatus {
            target_repo: target_repo.to_string(),
            target_sha: target_sha.to_string(),
            latest_run_id: row.get("run_id"),
            latest_verdict,
            // Only a recorded pass unblocks; an unfinished run is not
            // attestation.
            blocked: latest_verdict != Some(crate::event::VerdictState::Pass),
        }))
    }

    async fn check_spans(&self, run_id: &str, check_id: &str) -> Result<Vec<Span>, StoreError> {
        let rows = sqlx::query(
            "SELECT seq, check_id, layer, ok, detail FROM spans              WHERE run_id = ? AND check_id = ? ORDER BY seq",
        )
        .bind(run_id)
        .bind(check_id)
        .fetch_all(&self.pool)
        .await?;
        Ok(rows
            .iter()
            .map(|row| Span {
                seq: row.get::<i64, _>("seq") as u64,
                check_id: row.get("check_id"),
                layer: row.get("layer"),
                ok: row.get::<i64, _>("ok") != 0,
                detail: row.get("detail"),
            })
            .collect())
    }
}

pub(super) async fn begin_run(
    connection: &mut sqlx::SqliteConnection,
    meta: &RunMeta,
) -> Result<(), StoreError> {
    let name = verification_name(&meta.verification);
    let verification_id = verification_key(meta.scope.project_id.as_deref(), &name);

    // Fold the dimension rows first (idempotent identity upserts),
    // then the run row referencing them — one transaction, so the
    // writer's referential integrity can't be observed half-done.
    if let Some(project) = &meta.scope.project_id {
        sqlx::query(
            "INSERT OR IGNORE INTO projects (project_id, workspace_id) VALUES (?, 'local')",
        )
        .bind(project)
        .execute(&mut *connection)
        .await?;
    }
    sqlx::query(
        "INSERT OR IGNORE INTO verifications \
             (verification_id, project_id, name, definition_path) VALUES (?, ?, ?, ?)",
    )
    .bind(&verification_id)
    .bind(&meta.scope.project_id)
    .bind(&name)
    .bind(&meta.verification)
    .execute(&mut *connection)
    .await?;

    sqlx::query(
        "INSERT INTO runs (run_id, verification, schema_version, inputs, started_at, \
             parent_run_id, origin, workspace_id, project_id, verification_id, verifier_repo, \
             verifier_sha, target_repo, target_sha, branch, pr, ci_url, shard_origin) \
             VALUES (?, ?, ?, ?, ?, ?, ?, 'local', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&meta.run_id)
    .bind(&meta.verification)
    .bind(&meta.schema_version)
    .bind(serde_json::to_string(&meta.inputs)?)
    .bind(fmt_ts(&meta.started_at))
    .bind(&meta.lineage.parent_run_id)
    .bind(meta.lineage.origin.map(run_origin_token))
    .bind(&meta.scope.project_id)
    .bind(&verification_id)
    .bind(&meta.scope.verifier_repo)
    .bind(&meta.scope.verifier_sha)
    .bind(&meta.scope.target_repo)
    .bind(&meta.scope.target_sha)
    .bind(&meta.scope.branch)
    .bind(&meta.scope.pr)
    .bind(&meta.scope.ci_url)
    .bind(meta.lineage.origin == Some(RunOrigin::Shard))
    .execute(&mut *connection)
    .await?;
    Ok(())
}

pub(super) async fn append_event(
    connection: &mut sqlx::SqliteConnection,
    run_id: &str,
    event: &Event,
) -> Result<(), StoreError> {
    let line = serde_json::to_string(event)?;

    sqlx::query("INSERT INTO events (run_id, seq, ts, kind, payload) VALUES (?, ?, ?, ?, ?)")
        .bind(run_id)
        .bind(event.seq as i64)
        .bind(fmt_ts(&event.ts))
        .bind(event.payload.kind())
        .bind(&line)
        .execute(&mut *connection)
        .await?;

    // Fold the derived projection row, if this event carries one.
    // Same transaction: the projections can never drift from the
    // event stream.
    match &event.payload {
        EventPayload::AssertionEvaluated {
            check_id,
            assertion_index,
            state,
            detail,
            // `step_index` (the implicit-judgment → step link) rides
            // the raw event JSON; the read side folds it from there.
            // The `assertions` projection stays index-keyed, so no
            // migration is needed for it here.
            ..
        } => {
            sqlx::query(
                "INSERT INTO assertions \
                     (run_id, seq, check_id, assertion_index, state, detail) \
                     VALUES (?, ?, ?, ?, ?, ?)",
            )
            .bind(run_id)
            .bind(event.seq as i64)
            .bind(check_id)
            .bind(*assertion_index as i64)
            .bind(super::verdict_token(state)?)
            .bind(detail)
            .execute(&mut *connection)
            .await?;
        }
        EventPayload::CheckFinished {
            check_id,
            criterion_id,
            verdict,
            ..
        } => {
            // A first step owner wins; the finished event fills the
            // projection for a check that emitted no step (#490).
            let step_criterion: Option<String> = sqlx::query_scalar(
                "SELECT json_extract(payload, '$.criterion_id') FROM events \
                     WHERE run_id = ? AND kind = 'step_started' \
                     AND json_extract(payload, '$.check_id') = ? \
                     ORDER BY seq LIMIT 1",
            )
            .bind(run_id)
            .bind(check_id)
            .fetch_optional(&mut *connection)
            .await?
            .flatten();
            let criterion = step_criterion.or_else(|| criterion_id.clone());
            sqlx::query(
                "INSERT INTO checks (run_id, check_id, criterion_id, verdict) \
                     VALUES (?, ?, ?, ?)",
            )
            .bind(run_id)
            .bind(check_id)
            .bind(criterion)
            .bind(verdict_token(verdict)?)
            .execute(&mut *connection)
            .await?;
        }
        EventPayload::CriterionFinished {
            criterion_id,
            verdict,
        } => {
            sqlx::query("INSERT INTO criteria (run_id, criterion_id, verdict) VALUES (?, ?, ?)")
                .bind(run_id)
                .bind(criterion_id)
                .bind(verdict_token(verdict)?)
                .execute(&mut *connection)
                .await?;
        }
        EventPayload::StepFinished {
            step_index,
            outcome,
            ..
        }
        | EventPayload::SetupStepFinished {
            step_index,
            outcome,
            ..
        } => {
            // Delivery-web span fold (#192): pair this finish with
            // the most recent matching `*_step_started`; a span row
            // exists only when that opener carried a layer tag —
            // untagged steps yield no row (honesty: no inference).
            let opener_kind = if matches!(event.payload, EventPayload::StepFinished { .. }) {
                "step_started"
            } else {
                "setup_step_started"
            };
            let opener: Option<(i64, String)> = sqlx::query_as(
                    "SELECT seq, payload FROM events                      WHERE run_id = ? AND kind = ?                      AND json_extract(payload, '$.step_index') = ? AND seq < ?                      ORDER BY seq DESC LIMIT 1",
                )
                .bind(run_id)
                .bind(opener_kind)
                .bind(*step_index as i64)
                .bind(event.seq as i64)
                .fetch_optional(&mut *connection)
                .await?;
            if let Some((opener_seq, payload)) = opener {
                let opener_evt: serde_json::Value = serde_json::from_str(&payload)?;
                if !matches!(outcome, crate::event::StepOutcome::Skipped { .. })
                    && let Some(layer) = opener_evt.get("layer").and_then(|l| l.as_str())
                {
                    let ok = matches!(outcome, crate::event::StepOutcome::Ok);
                    let detail = match outcome {
                        crate::event::StepOutcome::Ok => None,
                        crate::event::StepOutcome::Error => Some("error"),
                        crate::event::StepOutcome::Timeout => Some("timeout"),
                        crate::event::StepOutcome::Skipped { .. } => unreachable!(),
                    };
                    sqlx::query(
                            "INSERT INTO spans (run_id, seq, check_id, layer, ok, detail)                              VALUES (?, ?, ?, ?, ?, ?)",
                        )
                        .bind(run_id)
                        .bind(opener_seq)
                        .bind(opener_evt.get("check_id").and_then(|c| c.as_str()))
                        .bind(layer)
                        .bind(ok as i64)
                        .bind(detail)
                        .execute(&mut *connection)
                        .await?;
                }
            }
        }
        EventPayload::RunFinished { verdict, .. } => {
            let started_at: Option<String> =
                sqlx::query_scalar("SELECT started_at FROM runs WHERE run_id = ?")
                    .bind(run_id)
                    .fetch_optional(&mut *connection)
                    .await?;
            let started_at =
                started_at.ok_or_else(|| StoreError::UnknownRun(run_id.to_string()))?;
            let duration_ms = (event.ts - parse_ts(&started_at)?)
                .num_milliseconds()
                .max(0);
            if let Some(verdict) = verdict {
                sqlx::query(
                    "INSERT INTO run_verdicts (run_id, verdict, finished_at, duration_ms) \
                         VALUES (?, ?, ?, ?)",
                )
                .bind(run_id)
                .bind(verdict_token(verdict)?)
                .bind(fmt_ts(&event.ts))
                .bind(duration_ms)
                .execute(&mut *connection)
                .await?;
            }
            sqlx::query(
                "INSERT INTO run_terminals (run_id, status, terminal_at, duration_ms) \
                     VALUES (?, 'finished', ?, ?)",
            )
            .bind(run_id)
            .bind(fmt_ts(&event.ts))
            .bind(duration_ms)
            .execute(&mut *connection)
            .await?;
        }
        EventPayload::RunAborted { .. } => {
            let started_at: Option<String> =
                sqlx::query_scalar("SELECT started_at FROM runs WHERE run_id = ?")
                    .bind(run_id)
                    .fetch_optional(&mut *connection)
                    .await?;
            let started_at =
                started_at.ok_or_else(|| StoreError::UnknownRun(run_id.to_string()))?;
            let duration_ms = (event.ts - parse_ts(&started_at)?)
                .num_milliseconds()
                .max(0);
            sqlx::query(
                "INSERT INTO run_terminals (run_id, status, terminal_at, duration_ms) \
                     VALUES (?, 'aborted', ?, ?)",
            )
            .bind(run_id)
            .bind(fmt_ts(&event.ts))
            .bind(duration_ms)
            .execute(&mut *connection)
            .await?;
        }
        _ => {}
    }

    Ok(())
}
