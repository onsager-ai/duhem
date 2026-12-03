//! Populate the browser regression store with a finished, snapshot-free run.

use std::sync::Arc;

use duhem_evidence::{EventPayload, EvidenceWriter, SqliteStore, VerdictState, run_started};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let db = std::env::args_os()
        .nth(1)
        .ok_or_else(|| anyhow::anyhow!("usage: write_legacy_dashboard_run <db>"))?;
    let store = Arc::new(SqliteStore::open(db).await?);
    let run_id = "dashboard-legacy-run";
    let verification = "dashboard-legacy.yml";
    let mut writer = EvidenceWriter::begin(store, run_id, verification, Default::default()).await?;
    writer
        .append(run_started(verification, Default::default()))
        .await?;
    writer
        .append(EventPayload::RunFinished {
            body_verdict: None,
            verdict: Some(VerdictState::Pass),
        })
        .await?;
    writer.finish().await?;
    Ok(())
}
