//! Static export (#87): render the JSON API to files, copy the SPA
//! bundle and artifacts, and produce a self-contained directory a
//! plain file host (S3, GH Pages, `python -m http.server`) can serve.
//!
//! Layout under `--out`:
//!
//! ```text
//! index.html, assets/…                  # the SPA bundle
//! api/runs.json                         # GET /api/runs
//! api/runs/<run-id>.json                # GET /api/runs/:id
//! api/runs/<run-id>/trace.jsonl         # wire-format event stream
//! api/runs/<run-id>/checks/<c>::<k>.json
//! run/<run-id>/artifact/<sha>.<ext>     # artifact bytes (#53 path)
//! ```
//!
//! Every URL the export emits is relative to the export root, so the
//! tree works under any base path. Connection state is client-owned
//! and never enters these API snapshots.

use std::fs;
use std::path::Path;

use anyhow::Context;

use crate::model::RunsListEntry;
use crate::reader::{EvidenceReader, extension_for, sniff_content_type};
use crate::server::spa_assets;

#[derive(Debug, Default)]
pub struct ExportStats {
    pub runs: usize,
    pub checks: usize,
    pub artifacts: usize,
    pub spa_files: usize,
}

pub async fn export(reader: &EvidenceReader, out: &Path) -> anyhow::Result<ExportStats> {
    let mut stats = ExportStats::default();
    fs::create_dir_all(out).with_context(|| format!("create {}", out.display()))?;

    for (name, bytes) in spa_assets() {
        write_file(out, &name, &bytes)?;
        stats.spa_files += 1;
    }

    let list = reader.list().await?;
    write_file(out, "api/runs.json", &serde_json::to_vec_pretty(&list)?)?;

    let overview = reader.overview().await?;
    write_file(
        out,
        "api/overview.json",
        &serde_json::to_vec_pretty(&overview)?,
    )?;
    write_file(
        out,
        "api/recent.json",
        &serde_json::to_vec_pretty(&overview.recent)?,
    )?;
    let rollups = reader.verification_rollups().await?;
    write_file(
        out,
        "api/verifications.json",
        &serde_json::to_vec_pretty(&rollups)?,
    )?;

    for run_id in all_run_ids(&list) {
        export_run(reader, out, &run_id, &mut stats).await?;
    }

    for name in rollups
        .into_iter()
        .filter(|row| row.runs > 0)
        .map(|row| row.name)
    {
        let recent = reader.recent_runs(Some(&name), 12).await?;
        write_file(
            out,
            &format!("api/verifications/{name}/recent.json"),
            &serde_json::to_vec_pretty(&recent)?,
        )?;
        if let Some(history) = reader.verification_history(&name).await? {
            write_file(
                out,
                &format!("api/verifications/{name}/history.json"),
                &serde_json::to_vec_pretty(&history)?,
            )?;
        }
    }
    Ok(stats)
}

async fn export_evidence(
    reader: &EvidenceReader,
    out: &Path,
    run_id: &str,
    evidence: &mut [crate::model::ArtifactRef],
    stats: &mut ExportStats,
) -> anyhow::Result<()> {
    for artifact in evidence {
        if let Some((bytes, mime)) = reader.artifact(run_id, &artifact.id).await? {
            let rel = format!(
                "run/{run_id}/artifact/{}.{}",
                artifact.id,
                extension_for(mime)
            );
            if !out.join(&rel).exists() {
                stats.artifacts += 1;
                write_file(out, &rel, &bytes)?;
            }
            artifact.url = rel;
        }
    }
    Ok(())
}

async fn export_run(
    reader: &EvidenceReader,
    out: &Path,
    run_id: &str,
    stats: &mut ExportStats,
) -> anyhow::Result<()> {
    let Some(mut detail) = reader.run_detail(run_id).await? else {
        return Ok(());
    };
    for native in &mut detail.native {
        export_evidence(reader, out, &native.run_id, &mut native.evidence, stats).await?;
    }
    if let Some(mut failure) = reader.failure_envelope(run_id).await? {
        for check in &mut failure.failing {
            let source = check.run_id.as_deref().unwrap_or(run_id);
            export_evidence(reader, out, source, &mut check.artifacts, stats).await?;
        }
        for native in &mut failure.failing_native {
            export_evidence(reader, out, &native.run_id, &mut native.evidence, stats).await?;
        }
        write_file(
            out,
            &format!("api/runs/{run_id}/failure.json"),
            &serde_json::to_vec_pretty(&failure)?,
        )?;
    }
    let definition = if detail.has_definition {
        reader.run_definition(run_id).await?
    } else {
        None
    };
    detail.has_definition = definition.is_some();
    let definition_rel = format!("api/runs/{run_id}/definition");
    if let Some(definition) = definition {
        write_file(out, &definition_rel, definition.as_bytes())?;
    } else {
        // Re-export may reuse a directory that held a snapshot for this run.
        let path = export_path(out, &definition_rel)?;
        match fs::remove_file(&path) {
            Ok(()) => {}
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => {}
            Err(err) => return Err(err).with_context(|| format!("remove {}", path.display())),
        }
    }
    write_file(
        out,
        &format!("api/runs/{run_id}.json"),
        &serde_json::to_vec_pretty(&detail)?,
    )?;

    let trace = reader
        .raw_events_jsonl(run_id)
        .await?
        .context("run listed a moment ago vanished")?;
    write_file(
        out,
        &format!("api/runs/{run_id}/trace.jsonl"),
        trace.as_bytes(),
    )?;
    stats.runs += 1;

    for criterion in &detail.criteria {
        for check in &criterion.checks {
            let Some(mut check_detail) = reader
                .check_detail(run_id, &criterion.id, &check.id)
                .await?
            else {
                continue;
            };
            for artifact in &mut check_detail.artifacts {
                let Some((bytes, mime)) = reader.artifact(run_id, &artifact.id).await? else {
                    continue;
                };
                let ext = extension_for(sniff_content_type(&bytes));
                debug_assert_eq!(mime, sniff_content_type(&bytes));
                let rel = format!("run/{run_id}/artifact/{}.{ext}", artifact.id);
                if !out.join(&rel).exists() {
                    write_file(out, &rel, &bytes)?;
                    stats.artifacts += 1;
                }
                // Relative to the export root — the SPA fetches it
                // relative to the document base.
                artifact.url = rel;
            }
            // Replay embeds resolved media refs in addition to the flat
            // artifact list. Rewrite both so static exports are as complete
            // as serve mode and never retain `/api/...` URLs.
            for replay in check_detail
                .replay
                .iter_mut()
                .chain(check_detail.sessions.iter_mut())
            {
                let urls: std::collections::BTreeMap<_, _> = check_detail
                    .artifacts
                    .iter()
                    .map(|a| (a.id.clone(), a.url.clone()))
                    .collect();
                for step in &mut replay.steps {
                    if let Some(shot) = &mut step.screenshot
                        && let Some(url) = urls.get(&shot.id)
                    {
                        shot.url = url.clone();
                    }
                }
                if let Some(video) = &mut replay.video
                    && let Some(url) = urls.get(&video.artifact.id)
                {
                    video.artifact.url = url.clone();
                }
            }
            write_file(
                out,
                &format!(
                    "api/runs/{run_id}/checks/{}::{}.json",
                    criterion.id, check.id
                ),
                &serde_json::to_vec_pretty(&check_detail)?,
            )?;
            stats.checks += 1;
        }
    }
    Ok(())
}

/// Every run id in the listing, parents and descendants alike — the
/// export walks the full recorded hierarchy, not just terminal leaves,
/// so a parent run's own detail/trace/checks are exported too.
fn all_run_ids(list: &[RunsListEntry]) -> Vec<String> {
    let mut ids = Vec::new();
    for entry in list {
        ids.push(entry.run_id.clone());
        if let Some(children) = &entry.children {
            ids.extend(all_run_ids(children));
        }
    }
    ids
}

/// Resolve `rel` under `out`, refusing any path that could escape the
/// export root. Several `rel` segments are evidence-derived strings
/// (run dir names, criterion / check ids from the trace), so a
/// malicious or corrupted trace must not be able to smuggle `..`,
/// an absolute path, or a drive prefix into a write location.
fn export_path(out: &Path, rel: &str) -> anyhow::Result<std::path::PathBuf> {
    let rel_path = Path::new(rel);
    let escapes = rel_path
        .components()
        .any(|c| !matches!(c, std::path::Component::Normal(_)));
    if escapes || rel.is_empty() {
        anyhow::bail!("refusing to export path {rel:?}: it would escape the output directory");
    }
    Ok(out.join(rel_path))
}

fn write_file(out: &Path, rel: &str, bytes: &[u8]) -> anyhow::Result<()> {
    let path = export_path(out, rel)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    fs::write(&path, bytes).with_context(|| format!("write {}", path.display()))?;
    Ok(())
}
