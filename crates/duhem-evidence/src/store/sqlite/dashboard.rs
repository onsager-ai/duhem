//! Compact SQLite queries for dashboard counts, facets and recent rows.

use chrono::{TimeDelta, Utc};
use sqlx::{QueryBuilder, Row, Sqlite};

use super::{
    RunCursor, RunDisplayState, RunOverviewCounts, RunRootFilter, RunTreeFilter, SqliteStore,
    StoreError, VerificationRollup, fmt_ts, parse_run_status, parse_ts, parse_verdict,
};
use crate::ORPHAN_THRESHOLD;

const VISIBLE: &str = "
    visible(run_id, root_id) AS (
        SELECT run_id, run_id FROM runs WHERE parent_run_id IS NULL
        UNION ALL
        SELECT child.run_id, visible.root_id
        FROM visible JOIN runs child ON child.parent_run_id = visible.run_id
    )
";

const CATALOG: &str = "
    catalog AS (
        SELECT r.run_id, visible.root_id, r.started_at,
               COALESCE(v.name, legacy.name) AS name,
               CASE WHEN o.run_id IS NULL THEN verdicts.verdict ELSE o.verdict END AS verdict,
               COALESCE(o.status, terminals.status,
                   CASE WHEN EXISTS(SELECT 1 FROM runs shard
                                    WHERE shard.parent_run_id = r.run_id AND shard.shard_origin = 1)
                        THEN 'pending'
                        WHEN COALESCE(
                            (SELECT MAX(e.ts) FROM events e
                             WHERE e.run_id = r.run_id AND e.kind = 'run_heartbeat'), r.started_at
                        ) > (SELECT cutoff FROM read_clock) THEN 'running' ELSE 'orphaned' END
               ) AS status
        FROM visible JOIN runs r USING (run_id)
        LEFT JOIN run_verdicts verdicts USING (run_id)
        LEFT JOIN run_terminals terminals USING (run_id)
        LEFT JOIN verifications v ON v.verification_id = r.verification_id
        LEFT JOIN legacy ON r.verification_id IS NULL AND legacy.path = r.verification
        LEFT JOIN overrides o USING (run_id)
    )
";

async fn projections<'a>(
    store: &SqliteStore,
    overrides: &[RunDisplayState],
) -> Result<QueryBuilder<'a, Sqlite>, StoreError> {
    let mut query = QueryBuilder::new(
        "WITH RECURSIVE legacy AS (SELECT json_extract(value, '$[0]') AS path, json_extract(value, '$[1]') AS name FROM json_each(",
    );
    query.push_bind(store.legacy_verification_names().await?);
    query.push(")), overrides AS (SELECT json_extract(value, '$.run_id') AS run_id, json_extract(value, '$.verdict') AS verdict, json_extract(value, '$.status') AS status FROM json_each(");
    query.push_bind(serde_json::to_string(overrides)?);
    query
        .push(")), read_clock(cutoff) AS (VALUES (")
        .push_bind(heartbeat_cutoff())
        .push(")) ");
    Ok(query)
}

fn heartbeat_cutoff() -> String {
    fmt_ts(&(Utc::now() - TimeDelta::from_std(ORPHAN_THRESHOLD).expect("heartbeat threshold fits")))
}

pub(super) async fn run_overview_counts(
    store: &SqliteStore,
    overrides: &[RunDisplayState],
) -> Result<RunOverviewCounts, StoreError> {
    let row = projections(store, overrides)
        .await?
        .push(", ")
        .push(VISIBLE)
        .push(", ")
        .push(CATALOG)
        .push(
            ", ranked AS (
                SELECT verdict, status, ROW_NUMBER() OVER (
                    PARTITION BY name ORDER BY started_at DESC, run_id DESC
                ) AS position FROM catalog
             )
             SELECT COUNT(*) AS total,
                    COUNT(*) FILTER (WHERE verdict = 'pass') AS pass,
                    COUNT(*) FILTER (WHERE verdict = 'fail') AS fail,
                    COUNT(*) FILTER (WHERE verdict GLOB 'inconclusive:*') AS inconclusive,
                    COUNT(*) FILTER (WHERE status = 'running') AS running,
                    COUNT(*) FILTER (WHERE position = 1) AS verifications,
                    COUNT(*) FILTER (WHERE position = 1 AND verdict = 'fail') AS failing_verifications
             FROM ranked",
        )
        .build()
        .fetch_one(&store.pool)
        .await?;
    Ok(RunOverviewCounts {
        total: row.get::<i64, _>("total") as u64,
        pass: row.get::<i64, _>("pass") as u64,
        fail: row.get::<i64, _>("fail") as u64,
        inconclusive: row.get::<i64, _>("inconclusive") as u64,
        running: row.get::<i64, _>("running") as u64,
        verifications: row.get::<i64, _>("verifications") as u64,
        failing_verifications: row.get::<i64, _>("failing_verifications") as u64,
    })
}

pub(super) async fn verification_rollups(
    store: &SqliteStore,
    overrides: &[RunDisplayState],
) -> Result<Vec<VerificationRollup>, StoreError> {
    let rows = projections(store, overrides)
        .await?
        .push(", ")
        .push(VISIBLE)
        .push(", ")
        .push(CATALOG)
        .push(
            ", ranked AS (
                SELECT name, started_at, verdict, status,
                       COUNT(*) FILTER (WHERE run_id = root_id) OVER (PARTITION BY name) AS runs,
                       ROW_NUMBER() OVER (
                          PARTITION BY name ORDER BY (run_id = root_id) DESC, started_at DESC, run_id DESC
                       ) AS position
                FROM catalog
             )
             SELECT name, runs, started_at, verdict, status FROM ranked WHERE position = 1 ORDER BY name",
        )
        .build()
        .fetch_all(&store.pool)
        .await?;
    rows.into_iter()
        .map(|row| {
            let runs = row.get::<i64, _>("runs") as u64;
            let (started_at, verdict, status) = if runs == 0 {
                (None, None, None)
            } else {
                let verdict = row.get::<Option<String>, _>("verdict");
                let status = match row.get::<&str, _>("status") {
                    "pending" => crate::RunStatus::Pending,
                    "running" => crate::RunStatus::Running,
                    "orphaned" => crate::RunStatus::Orphaned,
                    terminal => parse_run_status(terminal)?,
                };
                (
                    Some(parse_ts(row.get("started_at"))?),
                    verdict.as_deref().map(parse_verdict).transpose()?,
                    Some(status),
                )
            };
            Ok(VerificationRollup {
                name: row.get("name"),
                runs,
                started_at,
                verdict,
                status,
            })
        })
        .collect()
}

pub(super) async fn recent_run_ids(
    store: &SqliteStore,
    verification: Option<&str>,
    limit: u32,
) -> Result<Vec<String>, StoreError> {
    let mut query = if let Some(name) = verification {
        let mut query = QueryBuilder::new(
            "WITH legacy AS (SELECT json_extract(value, '$[0]') AS path,
                                    json_extract(value, '$[1]') AS name FROM json_each(",
        );
        query
            .push_bind(store.legacy_verification_names().await?)
            .push(
                ")) SELECT r.run_id FROM runs r
                 WHERE r.parent_run_id IS NULL AND
                 (r.verification_id IN (SELECT verification_id FROM verifications WHERE name = ",
            )
            .push_bind(name)
            .push(") OR (r.verification_id IS NULL AND r.verification IN (SELECT path FROM legacy WHERE name = ")
            .push_bind(name)
            .push(")))");
        query
    } else {
        // Check ancestry for each newest candidate, without sorting every tree
        // or loading records outside the displayed recent rows.
        QueryBuilder::new(
            "SELECT r.run_id FROM runs r WHERE r.parent_run_id IS NULL OR EXISTS (
                 WITH RECURSIVE ancestors(run_id, parent_run_id) AS (
                     SELECT p.run_id, p.parent_run_id FROM runs p WHERE p.run_id = r.parent_run_id
                     UNION
                     SELECT p.run_id, p.parent_run_id FROM runs p JOIN ancestors a ON p.run_id = a.parent_run_id
                 )
                 SELECT 1 FROM ancestors WHERE parent_run_id IS NULL
             )",
        )
    };
    Ok(query
        .push(" ORDER BY r.started_at DESC, r.run_id DESC LIMIT ")
        .push_bind(limit)
        .build_query_scalar()
        .fetch_all(&store.pool)
        .await?)
}

pub(super) async fn filtered_run_roots(
    store: &SqliteStore,
    scope: &RunRootFilter,
    filter: &RunTreeFilter,
    before: Option<&RunCursor>,
    limit: u32,
    overrides: &[RunDisplayState],
) -> Result<Vec<RunCursor>, StoreError> {
    let mut query = projections(store, overrides).await?;
    query.push(" SELECT r.started_at, r.run_id FROM runs r WHERE r.parent_run_id IS NULL");
    super::root_scope(&mut query, scope, before);
    // Seek on root order first. The correlated walk visits only candidate
    // trees, and EXISTS stops as soon as it finds a matching descendant.
    query
        .push(
            " AND EXISTS (
                WITH RECURSIVE visible(run_id, root_id) AS (
                    SELECT r.run_id, r.run_id
                    UNION ALL
                    SELECT child.run_id, visible.root_id
                    FROM visible JOIN runs child ON child.parent_run_id = visible.run_id
                ), ",
        )
        .push(CATALOG)
        .push(" SELECT 1 FROM catalog WHERE 1");
    for (column, value) in [
        ("name = ", &filter.verification),
        ("substr(started_at, 1, 10) >= ", &filter.from),
        ("substr(started_at, 1, 10) <= ", &filter.to),
    ] {
        if let Some(value) = value {
            query.push(" AND ").push(column).push_bind(value);
        }
    }
    if !filter.verdicts.is_empty() {
        query
            .push(" AND (CASE WHEN verdict GLOB 'inconclusive:*' THEN 'inconclusive' ELSE verdict END) IN (SELECT value FROM json_each(")
            .push_bind(serde_json::to_string(&filter.verdicts)?)
            .push("))");
    }
    if !filter.statuses.is_empty() {
        query
            .push(" AND status IN (SELECT value FROM json_each(")
            .push_bind(serde_json::to_string(&filter.statuses)?)
            .push("))");
    }
    query.push(")");
    super::fetch_root_page(store, query, limit).await
}
