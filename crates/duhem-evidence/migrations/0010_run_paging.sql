-- Keyset traversal uses both columns, including ties in recorded start time.
CREATE INDEX runs_recent_page ON runs(started_at, run_id);
CREATE INDEX runs_root_page ON runs(started_at, run_id) WHERE parent_run_id IS NULL;
CREATE INDEX runs_root_repo_page ON runs(target_repo, started_at, run_id) WHERE parent_run_id IS NULL;
CREATE INDEX runs_root_branch_page ON runs(branch, started_at, run_id) WHERE parent_run_id IS NULL;
CREATE INDEX runs_root_pr_page ON runs(pr, started_at, run_id) WHERE parent_run_id IS NULL;
CREATE INDEX runs_verification_order ON runs(verification_id, started_at, run_id);
CREATE INDEX runs_legacy_verification_order ON runs(verification, started_at, run_id) WHERE verification_id IS NULL;
CREATE INDEX verifications_name ON verifications(name);
CREATE INDEX runs_shard_parent ON runs(parent_run_id) WHERE shard_origin = 1;
-- Dashboard lifecycle and distributed verdict queries read event headers
-- and a few specific payload kinds.
CREATE INDEX events_run_kind ON events(run_id, kind, seq);
