//! Recorded run trees for live pages and static exports.

use std::collections::BTreeMap;

use chrono::Utc;
use duhem_evidence::{RunCursor, RunRecord, RunRootFilter, verification_name};

use super::{
    EvidenceReader, ReaderError, distributed,
    tree::{descendant_run_ids, tree_verdict},
};
use crate::model::{EntryKind, RunsListEntry};

impl EvidenceReader {
    /// `GET /api/runs`: a recorded-lineage tree. Top-level rows have
    /// no parent; every descendant is nested under its recorded parent.
    pub async fn list(&self) -> Result<Vec<RunsListEntry>, ReaderError> {
        let records = self.store.list_runs().await?;
        let numbers = super::tree::run_numbers(&records);
        self.project_list(&records, &numbers).await
    }

    pub async fn list_page(
        &self,
        filter: &RunRootFilter,
        before: Option<&RunCursor>,
        limit: u32,
    ) -> Result<(Vec<RunsListEntry>, Option<RunCursor>), ReaderError> {
        let mut page = self.store.run_root_page(filter, before, limit + 1).await?;
        let next = if page.len() > limit as usize {
            page.pop();
            page.last().cloned()
        } else {
            None
        };
        let ids: Vec<_> = page.into_iter().map(|(_, id)| id).collect();
        let records = self.store.run_trees(&ids).await?;
        let ordinals = self.store.run_numbers(&records).await?;
        let numbers = records
            .iter()
            .map(|record| record.run_id.as_str())
            .zip(ordinals)
            .collect();
        Ok((self.project_list(&records, &numbers).await?, next))
    }

    async fn project_list(
        &self,
        records: &[RunRecord],
        numbers: &BTreeMap<&str, u32>,
    ) -> Result<Vec<RunsListEntry>, ReaderError> {
        let by_id: BTreeMap<&str, &RunRecord> = records
            .iter()
            .map(|record| (record.run_id.as_str(), record))
            .collect();
        let mut child_ids: BTreeMap<&str, Vec<&str>> = BTreeMap::new();
        for record in records {
            if let Some(parent) = record.lineage.parent_run_id.as_deref() {
                child_ids
                    .entry(parent)
                    .or_default()
                    .push(record.run_id.as_str());
            }
        }
        let mut entries: Vec<RunsListEntry> = records
            .iter()
            .filter(|record| record.lineage.parent_run_id.is_none())
            .map(|record| lineage_entry(record, &by_id, &child_ids, numbers))
            .collect();
        for entry in &mut entries {
            if let Some(coverage) = self.coverage(&entry.run_id, records, Utc::now()).await? {
                let ids = descendant_run_ids(&entry.run_id, records);
                entry.verdict = distributed::verdict(
                    &coverage,
                    tree_verdict(self.store.as_ref(), records, &ids).await?,
                );
                entry.status = coverage.status;
            }
        }
        sort_newest_first(&mut entries);
        Ok(entries)
    }
}

fn sort_newest_first(entries: &mut [RunsListEntry]) {
    // Newest first; runs with no parseable start sink to the bottom —
    // a bare `Reverse(Option)` would float them to the top instead,
    // since `None < Some` pre-reversal.
    entries.sort_by_key(|e| (e.started_at.is_none(), std::cmp::Reverse(e.started_at)));
}

pub(super) fn lineage_entry(
    record: &RunRecord,
    by_id: &BTreeMap<&str, &RunRecord>,
    child_ids: &BTreeMap<&str, Vec<&str>>,
    numbers: &BTreeMap<&str, u32>,
) -> RunsListEntry {
    let mut children: Vec<RunsListEntry> = child_ids
        .get(record.run_id.as_str())
        .into_iter()
        .flatten()
        .filter_map(|id| by_id.get(id).copied())
        .map(|child| lineage_entry(child, by_id, child_ids, numbers))
        .collect();
    children.sort_by_key(|child| (child.started_at, child.run_id.clone()));
    let has_children = !children.is_empty();
    RunsListEntry {
        target_repo: record.scope.target_repo.clone(),
        branch: record.scope.branch.clone(),
        pr: record.scope.pr.clone(),
        ci_url: record.scope.ci_url.clone(),
        run_id: record.run_id.clone(),
        verification: verification_name(&record.verification),
        run_number: numbers
            .get(record.run_id.as_str())
            .copied()
            .unwrap_or_default(),
        started_at: Some(record.started_at),
        duration_ms: record.duration_ms,
        verdict: record.verdict,
        kind: if has_children {
            EntryKind::RunSet
        } else {
            EntryKind::Leaf
        },
        status: record.status,
        parent_run_id: record.lineage.parent_run_id.clone(),
        origin: record.lineage.origin,
        children: has_children.then_some(children),
    }
}
