-- ============================================================
-- VersionLedger - Initial PostgreSQL schema
-- Run this ONCE against an empty database named version_ledger.
-- PostgreSQL 13+ recommended.
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. USERS
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(150),
    auth_provider_subject VARCHAR(255) UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. WORKSPACES
CREATE TABLE workspaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    owner_user_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (id)
);

-- 3. WORKSPACE MEMBERS
CREATE TABLE workspace_members (
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL DEFAULT 'member'
        CHECK (role IN ('owner', 'admin', 'member')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (workspace_id, user_id)
);

-- 4. INTEGRATIONS (GitHub, GitLab, Bitbucket, and Microsoft OAuth connections)
CREATE TABLE integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    connected_by UUID REFERENCES users(id),
    provider VARCHAR(20) NOT NULL
        CHECK (provider IN ('github', 'gitlab', 'bitbucket', 'microsoft')),
    base_url VARCHAR(500),
    provider_account_id VARCHAR(255),
    account_label VARCHAR(255),
    access_token_ciphertext TEXT,
    refresh_token_ciphertext TEXT,
    token_expires_at TIMESTAMPTZ,
    scopes JSONB NOT NULL DEFAULT '[]'::jsonb,
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'expired', 'revoked', 'error')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (workspace_id, provider, provider_account_id),
    UNIQUE (id, workspace_id)
);

-- 5. REPOSITORIES
CREATE TABLE repositories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    integration_id UUID NOT NULL,
    provider VARCHAR(20) NOT NULL DEFAULT 'github'
        CHECK (provider IN ('github', 'gitlab', 'bitbucket')),
    external_repository_id VARCHAR(255) NOT NULL,
    full_path VARCHAR(500) NOT NULL,
    repository_name VARCHAR(255) NOT NULL,
    owner_name VARCHAR(255) NOT NULL,
    web_url TEXT,
    description TEXT,
    default_branch VARCHAR(255),
    is_private BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (integration_id, workspace_id)
        REFERENCES integrations(id, workspace_id),
    UNIQUE (workspace_id, provider, external_repository_id),
    UNIQUE (id, workspace_id)
);

CREATE INDEX idx_repositories_provider ON repositories(workspace_id, provider);

-- 6. REPOSITORY COMMITS
CREATE TABLE repository_commits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_id UUID NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    sha VARCHAR(64) NOT NULL CHECK (LENGTH(sha) IN (40, 64)),
    commit_message TEXT,
    author_name VARCHAR(255),
    author_email VARCHAR(255),
    committed_at TIMESTAMPTZ,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (repository_id, sha),
    UNIQUE (id, repository_id)
);

-- 7. REPOSITORY REFS (branches and tags)
CREATE TABLE repository_refs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_id UUID NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    ref_name VARCHAR(255) NOT NULL,
    ref_type VARCHAR(20) NOT NULL CHECK (ref_type IN ('branch', 'tag')),
    latest_commit_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (latest_commit_id, repository_id)
        REFERENCES repository_commits(id, repository_id),
    UNIQUE (repository_id, ref_type, ref_name)
);

-- 8. ANALYSIS RUNS
CREATE TABLE analysis_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_id UUID NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    target_commit_id UUID NOT NULL,
    base_commit_id UUID,
    created_by UUID REFERENCES users(id),
    status VARCHAR(30) NOT NULL DEFAULT 'queued'
        CHECK (status IN (
            'queued', 'running', 'awaiting_review',
            'completed', 'partial', 'failed', 'cancelled'
        )),
    current_step VARCHAR(100),
    error_summary TEXT,
    idempotency_key VARCHAR(255),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (target_commit_id, repository_id)
        REFERENCES repository_commits(id, repository_id),
    FOREIGN KEY (base_commit_id, repository_id)
        REFERENCES repository_commits(id, repository_id),
    UNIQUE (id, repository_id),
    UNIQUE (repository_id, idempotency_key)
);

-- 9. ANALYSIS STEPS
CREATE TABLE analysis_steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analysis_run_id UUID NOT NULL REFERENCES analysis_runs(id) ON DELETE CASCADE,
    step_key VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'running', 'completed', 'failed', 'skipped')),
    input_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    output_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message TEXT,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (analysis_run_id, step_key)
);

-- 10. ANALYSIS FACTS
CREATE TABLE analysis_facts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analysis_run_id UUID NOT NULL REFERENCES analysis_runs(id) ON DELETE CASCADE,
    category VARCHAR(100) NOT NULL,
    subject VARCHAR(255),
    statement TEXT NOT NULL,
    confidence VARCHAR(20) NOT NULL CHECK (confidence IN ('high', 'medium', 'low')),
    is_inference BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (id, analysis_run_id)
);

-- 11. EVIDENCE ITEMS
CREATE TABLE evidence_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analysis_run_id UUID NOT NULL,
    repository_id UUID NOT NULL,
    commit_id UUID NOT NULL,
    evidence_type VARCHAR(50) NOT NULL,
    repository_path TEXT,
    line_start INTEGER,
    line_end INTEGER,
    content_hash VARCHAR(128),
    description TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (analysis_run_id, repository_id)
        REFERENCES analysis_runs(id, repository_id) ON DELETE CASCADE,
    FOREIGN KEY (commit_id, repository_id)
        REFERENCES repository_commits(id, repository_id),
    CHECK (line_start IS NULL OR line_start > 0),
    CHECK (line_end IS NULL OR line_end > 0),
    CHECK (line_start IS NULL OR line_end IS NULL OR line_end >= line_start),
    UNIQUE (id, analysis_run_id)
);

-- 12. FACT EVIDENCE (many-to-many)
CREATE TABLE fact_evidence (
    analysis_run_id UUID NOT NULL,
    fact_id UUID NOT NULL,
    evidence_id UUID NOT NULL,
    PRIMARY KEY (fact_id, evidence_id),
    FOREIGN KEY (fact_id, analysis_run_id)
        REFERENCES analysis_facts(id, analysis_run_id) ON DELETE CASCADE,
    FOREIGN KEY (evidence_id, analysis_run_id)
        REFERENCES evidence_items(id, analysis_run_id) ON DELETE CASCADE
);

-- 13. CHANGE IMPACTS
CREATE TABLE change_impacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analysis_run_id UUID NOT NULL,
    repository_id UUID NOT NULL,
    file_path TEXT NOT NULL,
    old_file_path TEXT,
    change_type VARCHAR(20) NOT NULL
        CHECK (change_type IN ('added', 'modified', 'deleted', 'renamed')),
    impact_type VARCHAR(50) NOT NULL
        CHECK (impact_type IN (
            'api', 'database', 'dependency', 'configuration',
            'test', 'documentation', 'other'
        )),
    affected_section VARCHAR(255),
    rationale TEXT,
    confidence VARCHAR(20)
        CHECK (confidence IN ('high', 'medium', 'low')),
    evidence_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (analysis_run_id, repository_id)
        REFERENCES analysis_runs(id, repository_id) ON DELETE CASCADE,
    FOREIGN KEY (evidence_id, analysis_run_id)
        REFERENCES evidence_items(id, analysis_run_id)
);

-- 14. DOCUMENTATION DRAFTS
CREATE TABLE documentation_drafts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analysis_run_id UUID NOT NULL REFERENCES analysis_runs(id) ON DELETE CASCADE,
    draft_number INTEGER NOT NULL DEFAULT 1 CHECK (draft_number > 0),
    content_markdown TEXT NOT NULL,
    content_hash VARCHAR(128) NOT NULL,
    generator_version VARCHAR(50),
    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'approved', 'discarded')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (analysis_run_id, draft_number),
    UNIQUE (id, analysis_run_id)
);

-- 15. DOCUMENTATION SNAPSHOTS (published versions)
CREATE TABLE documentation_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_id UUID NOT NULL,
    analysis_run_id UUID NOT NULL,
    draft_id UUID NOT NULL,
    commit_id UUID NOT NULL,
    previous_snapshot_id UUID,
    snapshot_number INTEGER NOT NULL CHECK (snapshot_number > 0),
    version_label VARCHAR(100),
    ref_name VARCHAR(255),
    content_markdown TEXT NOT NULL,
    content_hash VARCHAR(128) NOT NULL,
    verification_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    published_by UUID REFERENCES users(id),
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (analysis_run_id, repository_id)
        REFERENCES analysis_runs(id, repository_id),
    FOREIGN KEY (draft_id, analysis_run_id)
        REFERENCES documentation_drafts(id, analysis_run_id),
    FOREIGN KEY (commit_id, repository_id)
        REFERENCES repository_commits(id, repository_id),
    FOREIGN KEY (previous_snapshot_id, repository_id)
        REFERENCES documentation_snapshots(id, repository_id),
    UNIQUE (repository_id, snapshot_number),
    UNIQUE (repository_id, commit_id, content_hash),
    UNIQUE (id, repository_id),
    UNIQUE (id, analysis_run_id)
);

-- 16. DOCUMENTATION CLAIMS
CREATE TABLE documentation_claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analysis_run_id UUID NOT NULL,
    snapshot_id UUID,
    section_name VARCHAR(255),
    claim_text TEXT NOT NULL,
    claim_type VARCHAR(20) NOT NULL
        CHECK (claim_type IN ('observed', 'inferred', 'unknown')),
    confidence VARCHAR(20)
        CHECK (confidence IN ('high', 'medium', 'low')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (snapshot_id, analysis_run_id)
        REFERENCES documentation_snapshots(id, analysis_run_id),
    UNIQUE (id, analysis_run_id)
);

-- 17. CLAIM EVIDENCE (many-to-many)
CREATE TABLE claim_evidence (
    analysis_run_id UUID NOT NULL,
    claim_id UUID NOT NULL,
    evidence_id UUID NOT NULL,
    PRIMARY KEY (claim_id, evidence_id),
    FOREIGN KEY (claim_id, analysis_run_id)
        REFERENCES documentation_claims(id, analysis_run_id) ON DELETE CASCADE,
    FOREIGN KEY (evidence_id, analysis_run_id)
        REFERENCES evidence_items(id, analysis_run_id) ON DELETE CASCADE
);

-- 18. VERIFICATION CHECKS
CREATE TABLE verification_checks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analysis_run_id UUID NOT NULL,
    snapshot_id UUID,
    claim_id UUID,
    check_type VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL
        CHECK (status IN ('passed', 'failed', 'not_run', 'inconclusive')),
    message TEXT,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (snapshot_id, analysis_run_id)
        REFERENCES documentation_snapshots(id, analysis_run_id),
    FOREIGN KEY (claim_id, analysis_run_id)
        REFERENCES documentation_claims(id, analysis_run_id)
);

-- 19. TEAMS CHANNEL MAPPINGS
CREATE TABLE teams_channel_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL,
    repository_id UUID NOT NULL,
    integration_id UUID NOT NULL,
    team_id VARCHAR(255) NOT NULL,
    team_name VARCHAR(255),
    channel_id VARCHAR(255) NOT NULL,
    channel_name VARCHAR(255),
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (repository_id, workspace_id)
        REFERENCES repositories(id, workspace_id) ON DELETE CASCADE,
    FOREIGN KEY (integration_id, workspace_id)
        REFERENCES integrations(id, workspace_id),
    UNIQUE (repository_id, channel_id),
    UNIQUE (id, repository_id)
);

-- 20. NOTIFICATION DELIVERIES
CREATE TABLE notification_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repository_id UUID NOT NULL,
    snapshot_id UUID NOT NULL,
    channel_mapping_id UUID NOT NULL,
    provider_message_id VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'sent', 'failed')),
    error_message TEXT,
    idempotency_key VARCHAR(255) NOT NULL UNIQUE,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (snapshot_id, repository_id)
        REFERENCES documentation_snapshots(id, repository_id),
    FOREIGN KEY (channel_mapping_id, repository_id)
        REFERENCES teams_channel_mappings(id, repository_id)
);

-- 21. AUDIT LOGS
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id UUID,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- INDEXES
CREATE INDEX idx_workspace_members_user ON workspace_members(user_id);
CREATE INDEX idx_integrations_workspace ON integrations(workspace_id);
CREATE INDEX idx_repositories_workspace ON repositories(workspace_id);
CREATE INDEX idx_commits_repository ON repository_commits(repository_id, committed_at DESC);
CREATE INDEX idx_refs_repository ON repository_refs(repository_id);
CREATE INDEX idx_analysis_repository ON analysis_runs(repository_id, created_at DESC);
CREATE INDEX idx_analysis_status ON analysis_runs(status);
CREATE INDEX idx_analysis_steps_run ON analysis_steps(analysis_run_id);
CREATE INDEX idx_facts_run ON analysis_facts(analysis_run_id);
CREATE INDEX idx_evidence_run ON evidence_items(analysis_run_id);
CREATE INDEX idx_change_impacts_run ON change_impacts(analysis_run_id);
CREATE INDEX idx_snapshots_repository ON documentation_snapshots(repository_id, published_at DESC);
CREATE INDEX idx_claims_snapshot ON documentation_claims(snapshot_id);
CREATE INDEX idx_verification_run ON verification_checks(analysis_run_id);
CREATE INDEX idx_verification_status ON verification_checks(status);
CREATE INDEX idx_notifications_snapshot ON notification_deliveries(snapshot_id);
CREATE INDEX idx_audit_workspace ON audit_logs(workspace_id, created_at DESC);

-- AUTOMATIC updated_at TRIGGERS
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_workspaces_updated
BEFORE UPDATE ON workspaces
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_integrations_updated
BEFORE UPDATE ON integrations
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_repositories_updated
BEFORE UPDATE ON repositories
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_refs_updated
BEFORE UPDATE ON repository_refs
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_drafts_updated
BEFORE UPDATE ON documentation_drafts
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_teams_mappings_updated
BEFORE UPDATE ON teams_channel_mappings
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;
