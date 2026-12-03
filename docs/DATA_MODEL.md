# Data Model

This is a proposed MVP relational model. Use UUID primary keys unless there is a reason to use database-generated IDs. Add `created_at` and `updated_at` where appropriate.

## Tables

### users
- `id` UUID PK
- `email` unique
- `display_name`
- `created_at`

### workspaces
- `id` UUID PK
- `name`
- `owner_user_id` FK users
- `created_at`

### workspace_members
- `workspace_id` FK
- `user_id` FK
- `role` (`owner`, `admin`, `member`)
- composite PK (`workspace_id`, `user_id`)

### integrations
- `id` UUID PK
- `workspace_id` FK
- `provider` (`github`, `microsoft`)
- `provider_account_id`
- `encrypted_access_token` nullable
- `encrypted_refresh_token` nullable
- `token_expires_at` nullable
- `scopes` JSONB
- `status`
- `created_at`, `updated_at`

### repositories
- `id` UUID PK
- `workspace_id` FK
- `github_repository_id` unique within provider
- `owner`
- `name`
- `default_branch`
- `integration_id` FK
- `created_at`, `updated_at`

### repository_revisions
- `id` UUID PK
- `repository_id` FK
- `ref_name`
- `ref_type` (`branch`, `tag`, `commit`)
- `commit_sha` full SHA
- `commit_message`
- `committed_at`
- unique (`repository_id`, `commit_sha`)

### analysis_runs
- `id` UUID PK
- `repository_id` FK
- `revision_id` FK
- `base_revision_id` nullable FK repository_revisions
- `status`
- `current_step`
- `started_at`, `finished_at`
- `error_summary` nullable
- `idempotency_key` unique
- `created_by_user_id` FK users

### analysis_facts
- `id` UUID PK
- `analysis_run_id` FK
- `category`
- `statement`
- `confidence`
- `is_inference` boolean
- `evidence_ids` JSONB or normalised relation
- `created_at`

### evidence_items
- `id` UUID PK
- `analysis_run_id` FK
- `kind`
- `repository_path` nullable
- `line_start`, `line_end` nullable
- `commit_sha`
- `content_hash` nullable
- `description`
- `metadata` JSONB

### verification_checks
- `id` UUID PK
- `analysis_run_id` FK
- `check_type`
- `status` (`passed`, `failed`, `not_run`, `inconclusive`)
- `message`
- `evidence_ids` JSONB
- `created_at`

### documentation_snapshots
- `id` UUID PK
- `repository_id` FK
- `analysis_run_id` FK
- `commit_sha`
- `ref_name`
- `version_label` nullable
- `content_markdown`
- `content_hash`
- `verification_summary` JSONB
- `generator_version`
- `published_at`
- `published_by_user_id` FK users
- unique (`repository_id`, `commit_sha`, `content_hash`)

### teams_channel_mappings
- `id` UUID PK
- `workspace_id` FK
- `repository_id` FK
- `integration_id` FK
- `team_id`
- `team_name`
- `channel_id`
- `channel_name`
- `enabled` boolean
- `created_at`, `updated_at`

### notification_deliveries
- `id` UUID PK
- `snapshot_id` FK
- `channel_mapping_id` FK
- `provider_message_id` nullable
- `status` (`pending`, `sent`, `failed`)
- `error_code` nullable
- `sent_at` nullable
- `idempotency_key` unique
- `created_at`

## Relationships

- Workspace owns repositories and integrations.
- Repository has many revisions, analysis runs, snapshots, and channel mappings.
- Analysis run belongs to one target revision and optionally one base revision.
- Analysis run has many facts, evidence items, and verification checks.
- Snapshot is produced by one analysis run and is pinned to one full commit SHA.
- Notification delivery links one snapshot to one Teams channel mapping.

## Data integrity rules

- Never update a snapshot's `commit_sha` or Markdown content after publication.
- A new generated document creates a new snapshot (or a new draft before publication).
- Evidence records must refer to the same commit SHA as the analysed snapshot unless explicitly marked as base-revision comparison evidence.
- Use foreign keys and unique constraints to prevent duplicate deliveries and duplicate revision records.
- Avoid storing raw repository file contents longer than necessary; store only the minimum needed for evidence and generation.
