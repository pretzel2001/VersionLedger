import { pgTable, unique, uuid, varchar, timestamp, foreignKey, index, check, text, jsonb, bigint, boolean, integer, primaryKey } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const users = pgTable("users", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	email: varchar({ length: 255 }).notNull(),
	displayName: varchar("display_name", { length: 150 }),
	authProviderSubject: varchar("auth_provider_subject", { length: 255 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("users_email_key").on(table.email),
	unique("users_auth_provider_subject_key").on(table.authProviderSubject),
]);

export const workspaces = pgTable("workspaces", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: varchar({ length: 150 }).notNull(),
	ownerUserId: uuid("owner_user_id").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.ownerUserId],
			foreignColumns: [users.id],
			name: "workspaces_owner_user_id_fkey"
		}),
]);

export const integrations = pgTable("integrations", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	connectedBy: uuid("connected_by"),
	provider: varchar({ length: 20 }).notNull(),
	providerAccountId: varchar("provider_account_id", { length: 255 }),
	accountLabel: varchar("account_label", { length: 255 }),
	accessTokenCiphertext: text("access_token_ciphertext"),
	refreshTokenCiphertext: text("refresh_token_ciphertext"),
	tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true, mode: 'string' }),
	scopes: jsonb().default([]).notNull(),
	status: varchar({ length: 20 }).default('active').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_integrations_workspace").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "integrations_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.connectedBy],
			foreignColumns: [users.id],
			name: "integrations_connected_by_fkey"
		}),
	unique("integrations_workspace_id_provider_provider_account_id_key").on(table.workspaceId, table.providerAccountId, table.provider),
	unique("integrations_id_workspace_id_key").on(table.workspaceId, table.id),
	check("integrations_provider_check", sql`(provider)::text = ANY ((ARRAY['github'::character varying, 'microsoft'::character varying])::text[])`),
	check("integrations_status_check", sql`(status)::text = ANY ((ARRAY['active'::character varying, 'expired'::character varying, 'revoked'::character varying, 'error'::character varying])::text[])`),
]);

export const repositories = pgTable("repositories", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	integrationId: uuid("integration_id").notNull(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	githubRepositoryId: bigint("github_repository_id", { mode: "number" }).notNull(),
	repositoryName: varchar("repository_name", { length: 255 }).notNull(),
	ownerName: varchar("owner_name", { length: 255 }).notNull(),
	description: text(),
	defaultBranch: varchar("default_branch", { length: 255 }),
	isPrivate: boolean("is_private").default(false).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_repositories_workspace").using("btree", table.workspaceId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "repositories_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId, table.integrationId],
			foreignColumns: [integrations.id, integrations.workspaceId],
			name: "repositories_integration_id_workspace_id_fkey"
		}),
	unique("repositories_workspace_id_github_repository_id_key").on(table.workspaceId, table.githubRepositoryId),
	unique("repositories_id_workspace_id_key").on(table.workspaceId, table.id),
]);

export const repositoryCommits = pgTable("repository_commits", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	repositoryId: uuid("repository_id").notNull(),
	sha: varchar({ length: 64 }).notNull(),
	commitMessage: text("commit_message"),
	authorName: varchar("author_name", { length: 255 }),
	authorEmail: varchar("author_email", { length: 255 }),
	committedAt: timestamp("committed_at", { withTimezone: true, mode: 'string' }),
	fetchedAt: timestamp("fetched_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_commits_repository").using("btree", table.repositoryId.asc().nullsLast().op("timestamptz_ops"), table.committedAt.desc().nullsFirst().op("uuid_ops")),
	foreignKey({
			columns: [table.repositoryId],
			foreignColumns: [repositories.id],
			name: "repository_commits_repository_id_fkey"
		}).onDelete("cascade"),
	unique("repository_commits_repository_id_sha_key").on(table.sha, table.repositoryId),
	unique("repository_commits_id_repository_id_key").on(table.repositoryId, table.id),
	check("repository_commits_sha_check", sql`length((sha)::text) = ANY (ARRAY[40, 64])`),
]);

export const repositoryRefs = pgTable("repository_refs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	repositoryId: uuid("repository_id").notNull(),
	refName: varchar("ref_name", { length: 255 }).notNull(),
	refType: varchar("ref_type", { length: 20 }).notNull(),
	latestCommitId: uuid("latest_commit_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_refs_repository").using("btree", table.repositoryId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.repositoryId],
			foreignColumns: [repositories.id],
			name: "repository_refs_repository_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.repositoryId, table.latestCommitId],
			foreignColumns: [repositoryCommits.id, repositoryCommits.repositoryId],
			name: "repository_refs_latest_commit_id_repository_id_fkey"
		}),
	unique("repository_refs_repository_id_ref_type_ref_name_key").on(table.repositoryId, table.refType, table.refName),
	check("repository_refs_ref_type_check", sql`(ref_type)::text = ANY ((ARRAY['branch'::character varying, 'tag'::character varying])::text[])`),
]);

export const analysisRuns = pgTable("analysis_runs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	repositoryId: uuid("repository_id").notNull(),
	targetCommitId: uuid("target_commit_id").notNull(),
	baseCommitId: uuid("base_commit_id"),
	createdBy: uuid("created_by"),
	status: varchar({ length: 30 }).default('queued').notNull(),
	currentStep: varchar("current_step", { length: 100 }),
	errorSummary: text("error_summary"),
	idempotencyKey: varchar("idempotency_key", { length: 255 }),
	startedAt: timestamp("started_at", { withTimezone: true, mode: 'string' }),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_analysis_repository").using("btree", table.repositoryId.asc().nullsLast().op("timestamptz_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	index("idx_analysis_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.repositoryId],
			foreignColumns: [repositories.id],
			name: "analysis_runs_repository_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "analysis_runs_created_by_fkey"
		}),
	foreignKey({
			columns: [table.repositoryId, table.targetCommitId],
			foreignColumns: [repositoryCommits.id, repositoryCommits.repositoryId],
			name: "analysis_runs_target_commit_id_repository_id_fkey"
		}),
	foreignKey({
			columns: [table.repositoryId, table.baseCommitId],
			foreignColumns: [repositoryCommits.id, repositoryCommits.repositoryId],
			name: "analysis_runs_base_commit_id_repository_id_fkey"
		}),
	unique("analysis_runs_id_repository_id_key").on(table.repositoryId, table.id),
	unique("analysis_runs_repository_id_idempotency_key_key").on(table.repositoryId, table.idempotencyKey),
	check("analysis_runs_status_check", sql`(status)::text = ANY ((ARRAY['queued'::character varying, 'running'::character varying, 'awaiting_review'::character varying, 'completed'::character varying, 'partial'::character varying, 'failed'::character varying, 'cancelled'::character varying])::text[])`),
]);

export const analysisSteps = pgTable("analysis_steps", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	analysisRunId: uuid("analysis_run_id").notNull(),
	stepKey: varchar("step_key", { length: 100 }).notNull(),
	status: varchar({ length: 20 }).default('pending').notNull(),
	inputSummary: jsonb("input_summary").default({}).notNull(),
	outputSummary: jsonb("output_summary").default({}).notNull(),
	errorMessage: text("error_message"),
	startedAt: timestamp("started_at", { withTimezone: true, mode: 'string' }),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_analysis_steps_run").using("btree", table.analysisRunId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.analysisRunId],
			foreignColumns: [analysisRuns.id],
			name: "analysis_steps_analysis_run_id_fkey"
		}).onDelete("cascade"),
	unique("analysis_steps_analysis_run_id_step_key_key").on(table.stepKey, table.analysisRunId),
	check("analysis_steps_status_check", sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'running'::character varying, 'completed'::character varying, 'failed'::character varying, 'skipped'::character varying])::text[])`),
]);

export const analysisFacts = pgTable("analysis_facts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	analysisRunId: uuid("analysis_run_id").notNull(),
	category: varchar({ length: 100 }).notNull(),
	subject: varchar({ length: 255 }),
	statement: text().notNull(),
	confidence: varchar({ length: 20 }).notNull(),
	isInference: boolean("is_inference").default(false).notNull(),
	metadata: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_facts_run").using("btree", table.analysisRunId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.analysisRunId],
			foreignColumns: [analysisRuns.id],
			name: "analysis_facts_analysis_run_id_fkey"
		}).onDelete("cascade"),
	unique("analysis_facts_id_analysis_run_id_key").on(table.id, table.analysisRunId),
	check("analysis_facts_confidence_check", sql`(confidence)::text = ANY ((ARRAY['high'::character varying, 'medium'::character varying, 'low'::character varying])::text[])`),
]);

export const evidenceItems = pgTable("evidence_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	analysisRunId: uuid("analysis_run_id").notNull(),
	repositoryId: uuid("repository_id").notNull(),
	commitId: uuid("commit_id").notNull(),
	evidenceType: varchar("evidence_type", { length: 50 }).notNull(),
	repositoryPath: text("repository_path"),
	lineStart: integer("line_start"),
	lineEnd: integer("line_end"),
	contentHash: varchar("content_hash", { length: 128 }),
	description: text(),
	metadata: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_evidence_run").using("btree", table.analysisRunId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.analysisRunId, table.repositoryId],
			foreignColumns: [analysisRuns.id, analysisRuns.repositoryId],
			name: "evidence_items_analysis_run_id_repository_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.repositoryId, table.commitId],
			foreignColumns: [repositoryCommits.id, repositoryCommits.repositoryId],
			name: "evidence_items_commit_id_repository_id_fkey"
		}),
	unique("evidence_items_id_analysis_run_id_key").on(table.id, table.analysisRunId),
	check("evidence_items_line_start_check", sql`(line_start IS NULL) OR (line_start > 0)`),
	check("evidence_items_line_end_check", sql`(line_end IS NULL) OR (line_end > 0)`),
	check("evidence_items_check", sql`(line_start IS NULL) OR (line_end IS NULL) OR (line_end >= line_start)`),
]);

export const changeImpacts = pgTable("change_impacts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	analysisRunId: uuid("analysis_run_id").notNull(),
	repositoryId: uuid("repository_id").notNull(),
	filePath: text("file_path").notNull(),
	oldFilePath: text("old_file_path"),
	changeType: varchar("change_type", { length: 20 }).notNull(),
	impactType: varchar("impact_type", { length: 50 }).notNull(),
	affectedSection: varchar("affected_section", { length: 255 }),
	rationale: text(),
	confidence: varchar({ length: 20 }),
	evidenceId: uuid("evidence_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_change_impacts_run").using("btree", table.analysisRunId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.analysisRunId, table.repositoryId],
			foreignColumns: [analysisRuns.id, analysisRuns.repositoryId],
			name: "change_impacts_analysis_run_id_repository_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.analysisRunId, table.evidenceId],
			foreignColumns: [evidenceItems.id, evidenceItems.analysisRunId],
			name: "change_impacts_evidence_id_analysis_run_id_fkey"
		}),
	check("change_impacts_change_type_check", sql`(change_type)::text = ANY ((ARRAY['added'::character varying, 'modified'::character varying, 'deleted'::character varying, 'renamed'::character varying])::text[])`),
	check("change_impacts_impact_type_check", sql`(impact_type)::text = ANY ((ARRAY['api'::character varying, 'database'::character varying, 'dependency'::character varying, 'configuration'::character varying, 'test'::character varying, 'documentation'::character varying, 'other'::character varying])::text[])`),
	check("change_impacts_confidence_check", sql`(confidence)::text = ANY ((ARRAY['high'::character varying, 'medium'::character varying, 'low'::character varying])::text[])`),
]);

export const documentationDrafts = pgTable("documentation_drafts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	analysisRunId: uuid("analysis_run_id").notNull(),
	draftNumber: integer("draft_number").default(1).notNull(),
	contentMarkdown: text("content_markdown").notNull(),
	contentHash: varchar("content_hash", { length: 128 }).notNull(),
	generatorVersion: varchar("generator_version", { length: 50 }),
	status: varchar({ length: 20 }).default('draft').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.analysisRunId],
			foreignColumns: [analysisRuns.id],
			name: "documentation_drafts_analysis_run_id_fkey"
		}).onDelete("cascade"),
	unique("documentation_drafts_id_analysis_run_id_key").on(table.id, table.analysisRunId),
	unique("documentation_drafts_analysis_run_id_draft_number_key").on(table.draftNumber, table.analysisRunId),
	check("documentation_drafts_draft_number_check", sql`draft_number > 0`),
	check("documentation_drafts_status_check", sql`(status)::text = ANY ((ARRAY['draft'::character varying, 'approved'::character varying, 'discarded'::character varying])::text[])`),
]);

export const documentationSnapshots = pgTable("documentation_snapshots", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	repositoryId: uuid("repository_id").notNull(),
	analysisRunId: uuid("analysis_run_id").notNull(),
	draftId: uuid("draft_id").notNull(),
	commitId: uuid("commit_id").notNull(),
	previousSnapshotId: uuid("previous_snapshot_id"),
	snapshotNumber: integer("snapshot_number").notNull(),
	versionLabel: varchar("version_label", { length: 100 }),
	refName: varchar("ref_name", { length: 255 }),
	contentMarkdown: text("content_markdown").notNull(),
	contentHash: varchar("content_hash", { length: 128 }).notNull(),
	verificationSummary: jsonb("verification_summary").default({}).notNull(),
	publishedBy: uuid("published_by"),
	publishedAt: timestamp("published_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_snapshots_repository").using("btree", table.repositoryId.asc().nullsLast().op("timestamptz_ops"), table.publishedAt.desc().nullsFirst().op("timestamptz_ops")),
	foreignKey({
			columns: [table.publishedBy],
			foreignColumns: [users.id],
			name: "documentation_snapshots_published_by_fkey"
		}),
	foreignKey({
			columns: [table.repositoryId, table.analysisRunId],
			foreignColumns: [analysisRuns.id, analysisRuns.repositoryId],
			name: "documentation_snapshots_analysis_run_id_repository_id_fkey"
		}),
	foreignKey({
			columns: [table.analysisRunId, table.draftId],
			foreignColumns: [documentationDrafts.id, documentationDrafts.analysisRunId],
			name: "documentation_snapshots_draft_id_analysis_run_id_fkey"
		}),
	foreignKey({
			columns: [table.repositoryId, table.commitId],
			foreignColumns: [repositoryCommits.id, repositoryCommits.repositoryId],
			name: "documentation_snapshots_commit_id_repository_id_fkey"
		}),
	foreignKey({
			columns: [table.repositoryId, table.previousSnapshotId],
			foreignColumns: [table.id, table.repositoryId],
			name: "documentation_snapshots_previous_snapshot_id_repository_id_fkey"
		}),
	unique("documentation_snapshots_repository_id_snapshot_number_key").on(table.snapshotNumber, table.repositoryId),
	unique("documentation_snapshots_repository_id_commit_id_content_has_key").on(table.repositoryId, table.contentHash, table.commitId),
	unique("documentation_snapshots_id_repository_id_key").on(table.repositoryId, table.id),
	unique("documentation_snapshots_id_analysis_run_id_key").on(table.id, table.analysisRunId),
	check("documentation_snapshots_snapshot_number_check", sql`snapshot_number > 0`),
]);

export const documentationClaims = pgTable("documentation_claims", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	analysisRunId: uuid("analysis_run_id").notNull(),
	snapshotId: uuid("snapshot_id"),
	sectionName: varchar("section_name", { length: 255 }),
	claimText: text("claim_text").notNull(),
	claimType: varchar("claim_type", { length: 20 }).notNull(),
	confidence: varchar({ length: 20 }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_claims_snapshot").using("btree", table.snapshotId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.analysisRunId, table.snapshotId],
			foreignColumns: [documentationSnapshots.id, documentationSnapshots.analysisRunId],
			name: "documentation_claims_snapshot_id_analysis_run_id_fkey"
		}),
	unique("documentation_claims_id_analysis_run_id_key").on(table.id, table.analysisRunId),
	check("documentation_claims_claim_type_check", sql`(claim_type)::text = ANY ((ARRAY['observed'::character varying, 'inferred'::character varying, 'unknown'::character varying])::text[])`),
	check("documentation_claims_confidence_check", sql`(confidence)::text = ANY ((ARRAY['high'::character varying, 'medium'::character varying, 'low'::character varying])::text[])`),
]);

export const verificationChecks = pgTable("verification_checks", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	analysisRunId: uuid("analysis_run_id").notNull(),
	snapshotId: uuid("snapshot_id"),
	claimId: uuid("claim_id"),
	checkType: varchar("check_type", { length: 100 }).notNull(),
	status: varchar({ length: 20 }).notNull(),
	message: text(),
	details: jsonb().default({}).notNull(),
	executedAt: timestamp("executed_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_verification_run").using("btree", table.analysisRunId.asc().nullsLast().op("uuid_ops")),
	index("idx_verification_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.analysisRunId, table.snapshotId],
			foreignColumns: [documentationSnapshots.id, documentationSnapshots.analysisRunId],
			name: "verification_checks_snapshot_id_analysis_run_id_fkey"
		}),
	foreignKey({
			columns: [table.analysisRunId, table.claimId],
			foreignColumns: [documentationClaims.id, documentationClaims.analysisRunId],
			name: "verification_checks_claim_id_analysis_run_id_fkey"
		}),
	check("verification_checks_status_check", sql`(status)::text = ANY ((ARRAY['passed'::character varying, 'failed'::character varying, 'not_run'::character varying, 'inconclusive'::character varying])::text[])`),
]);

export const teamsChannelMappings = pgTable("teams_channel_mappings", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	repositoryId: uuid("repository_id").notNull(),
	integrationId: uuid("integration_id").notNull(),
	teamId: varchar("team_id", { length: 255 }).notNull(),
	teamName: varchar("team_name", { length: 255 }),
	channelId: varchar("channel_id", { length: 255 }).notNull(),
	channelName: varchar("channel_name", { length: 255 }),
	isEnabled: boolean("is_enabled").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.workspaceId, table.repositoryId],
			foreignColumns: [repositories.id, repositories.workspaceId],
			name: "teams_channel_mappings_repository_id_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.workspaceId, table.integrationId],
			foreignColumns: [integrations.id, integrations.workspaceId],
			name: "teams_channel_mappings_integration_id_workspace_id_fkey"
		}),
	unique("teams_channel_mappings_repository_id_channel_id_key").on(table.repositoryId, table.channelId),
	unique("teams_channel_mappings_id_repository_id_key").on(table.repositoryId, table.id),
]);

export const notificationDeliveries = pgTable("notification_deliveries", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	repositoryId: uuid("repository_id").notNull(),
	snapshotId: uuid("snapshot_id").notNull(),
	channelMappingId: uuid("channel_mapping_id").notNull(),
	providerMessageId: varchar("provider_message_id", { length: 255 }),
	status: varchar({ length: 20 }).default('pending').notNull(),
	errorMessage: text("error_message"),
	idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull(),
	sentAt: timestamp("sent_at", { withTimezone: true, mode: 'string' }),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_notifications_snapshot").using("btree", table.snapshotId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.repositoryId, table.snapshotId],
			foreignColumns: [documentationSnapshots.id, documentationSnapshots.repositoryId],
			name: "notification_deliveries_snapshot_id_repository_id_fkey"
		}),
	foreignKey({
			columns: [table.repositoryId, table.channelMappingId],
			foreignColumns: [teamsChannelMappings.id, teamsChannelMappings.repositoryId],
			name: "notification_deliveries_channel_mapping_id_repository_id_fkey"
		}),
	unique("notification_deliveries_idempotency_key_key").on(table.idempotencyKey),
	check("notification_deliveries_status_check", sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'sent'::character varying, 'failed'::character varying])::text[])`),
]);

export const auditLogs = pgTable("audit_logs", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	workspaceId: uuid("workspace_id").notNull(),
	actorUserId: uuid("actor_user_id"),
	action: varchar({ length: 100 }).notNull(),
	entityType: varchar("entity_type", { length: 100 }).notNull(),
	entityId: uuid("entity_id"),
	details: jsonb().default({}).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_audit_workspace").using("btree", table.workspaceId.asc().nullsLast().op("timestamptz_ops"), table.createdAt.desc().nullsFirst().op("timestamptz_ops")),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "audit_logs_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.actorUserId],
			foreignColumns: [users.id],
			name: "audit_logs_actor_user_id_fkey"
		}),
]);

export const factEvidence = pgTable("fact_evidence", {
	analysisRunId: uuid("analysis_run_id").notNull(),
	factId: uuid("fact_id").notNull(),
	evidenceId: uuid("evidence_id").notNull(),
}, (table) => [
	foreignKey({
			columns: [table.analysisRunId, table.factId],
			foreignColumns: [analysisFacts.id, analysisFacts.analysisRunId],
			name: "fact_evidence_fact_id_analysis_run_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.analysisRunId, table.evidenceId],
			foreignColumns: [evidenceItems.id, evidenceItems.analysisRunId],
			name: "fact_evidence_evidence_id_analysis_run_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.factId, table.evidenceId], name: "fact_evidence_pkey"}),
]);

export const claimEvidence = pgTable("claim_evidence", {
	analysisRunId: uuid("analysis_run_id").notNull(),
	claimId: uuid("claim_id").notNull(),
	evidenceId: uuid("evidence_id").notNull(),
}, (table) => [
	foreignKey({
			columns: [table.analysisRunId, table.claimId],
			foreignColumns: [documentationClaims.id, documentationClaims.analysisRunId],
			name: "claim_evidence_claim_id_analysis_run_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.analysisRunId, table.evidenceId],
			foreignColumns: [evidenceItems.id, evidenceItems.analysisRunId],
			name: "claim_evidence_evidence_id_analysis_run_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.evidenceId, table.claimId], name: "claim_evidence_pkey"}),
]);

export const workspaceMembers = pgTable("workspace_members", {
	workspaceId: uuid("workspace_id").notNull(),
	userId: uuid("user_id").notNull(),
	role: varchar({ length: 20 }).default('member').notNull(),
	joinedAt: timestamp("joined_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_workspace_members_user").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.workspaceId],
			foreignColumns: [workspaces.id],
			name: "workspace_members_workspace_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "workspace_members_user_id_fkey"
		}).onDelete("cascade"),
	primaryKey({ columns: [table.workspaceId, table.userId], name: "workspace_members_pkey"}),
	check("workspace_members_role_check", sql`(role)::text = ANY ((ARRAY['owner'::character varying, 'admin'::character varying, 'member'::character varying])::text[])`),
]);
