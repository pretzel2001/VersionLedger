-- Current sql file was generated after introspecting the database
-- If you want to run this migration please uncomment this code before executing migrations
/*
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"display_name" varchar(150),
	"auth_provider_subject" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_key" UNIQUE("email"),
	CONSTRAINT "users_auth_provider_subject_key" UNIQUE("auth_provider_subject")
);
--> statement-breakpoint
CREATE TABLE "workspaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(150) NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "integrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"connected_by" uuid,
	"provider" varchar(20) NOT NULL,
	"provider_account_id" varchar(255),
	"account_label" varchar(255),
	"access_token_ciphertext" text,
	"refresh_token_ciphertext" text,
	"token_expires_at" timestamp with time zone,
	"scopes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "integrations_workspace_id_provider_provider_account_id_key" UNIQUE("workspace_id","provider_account_id","provider"),
	CONSTRAINT "integrations_id_workspace_id_key" UNIQUE("workspace_id","id"),
	CONSTRAINT "integrations_provider_check" CHECK ((provider)::text = ANY ((ARRAY['github'::character varying, 'microsoft'::character varying])::text[])),
	CONSTRAINT "integrations_status_check" CHECK ((status)::text = ANY ((ARRAY['active'::character varying, 'expired'::character varying, 'revoked'::character varying, 'error'::character varying])::text[]))
);
--> statement-breakpoint
CREATE TABLE "repositories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"integration_id" uuid NOT NULL,
	"github_repository_id" bigint NOT NULL,
	"repository_name" varchar(255) NOT NULL,
	"owner_name" varchar(255) NOT NULL,
	"description" text,
	"default_branch" varchar(255),
	"is_private" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "repositories_workspace_id_github_repository_id_key" UNIQUE("workspace_id","github_repository_id"),
	CONSTRAINT "repositories_id_workspace_id_key" UNIQUE("workspace_id","id")
);
--> statement-breakpoint
CREATE TABLE "repository_commits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"repository_id" uuid NOT NULL,
	"sha" varchar(64) NOT NULL,
	"commit_message" text,
	"author_name" varchar(255),
	"author_email" varchar(255),
	"committed_at" timestamp with time zone,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "repository_commits_repository_id_sha_key" UNIQUE("sha","repository_id"),
	CONSTRAINT "repository_commits_id_repository_id_key" UNIQUE("repository_id","id"),
	CONSTRAINT "repository_commits_sha_check" CHECK (length((sha)::text) = ANY (ARRAY[40, 64]))
);
--> statement-breakpoint
CREATE TABLE "repository_refs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"repository_id" uuid NOT NULL,
	"ref_name" varchar(255) NOT NULL,
	"ref_type" varchar(20) NOT NULL,
	"latest_commit_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "repository_refs_repository_id_ref_type_ref_name_key" UNIQUE("repository_id","ref_type","ref_name"),
	CONSTRAINT "repository_refs_ref_type_check" CHECK ((ref_type)::text = ANY ((ARRAY['branch'::character varying, 'tag'::character varying])::text[]))
);
--> statement-breakpoint
CREATE TABLE "analysis_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"repository_id" uuid NOT NULL,
	"target_commit_id" uuid NOT NULL,
	"base_commit_id" uuid,
	"created_by" uuid,
	"status" varchar(30) DEFAULT 'queued' NOT NULL,
	"current_step" varchar(100),
	"error_summary" text,
	"idempotency_key" varchar(255),
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analysis_runs_id_repository_id_key" UNIQUE("repository_id","id"),
	CONSTRAINT "analysis_runs_repository_id_idempotency_key_key" UNIQUE("repository_id","idempotency_key"),
	CONSTRAINT "analysis_runs_status_check" CHECK ((status)::text = ANY ((ARRAY['queued'::character varying, 'running'::character varying, 'awaiting_review'::character varying, 'completed'::character varying, 'partial'::character varying, 'failed'::character varying, 'cancelled'::character varying])::text[]))
);
--> statement-breakpoint
CREATE TABLE "analysis_steps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"analysis_run_id" uuid NOT NULL,
	"step_key" varchar(100) NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"input_summary" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"output_summary" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"error_message" text,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analysis_steps_analysis_run_id_step_key_key" UNIQUE("step_key","analysis_run_id"),
	CONSTRAINT "analysis_steps_status_check" CHECK ((status)::text = ANY ((ARRAY['pending'::character varying, 'running'::character varying, 'completed'::character varying, 'failed'::character varying, 'skipped'::character varying])::text[]))
);
--> statement-breakpoint
CREATE TABLE "analysis_facts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"analysis_run_id" uuid NOT NULL,
	"category" varchar(100) NOT NULL,
	"subject" varchar(255),
	"statement" text NOT NULL,
	"confidence" varchar(20) NOT NULL,
	"is_inference" boolean DEFAULT false NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analysis_facts_id_analysis_run_id_key" UNIQUE("id","analysis_run_id"),
	CONSTRAINT "analysis_facts_confidence_check" CHECK ((confidence)::text = ANY ((ARRAY['high'::character varying, 'medium'::character varying, 'low'::character varying])::text[]))
);
--> statement-breakpoint
CREATE TABLE "evidence_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"analysis_run_id" uuid NOT NULL,
	"repository_id" uuid NOT NULL,
	"commit_id" uuid NOT NULL,
	"evidence_type" varchar(50) NOT NULL,
	"repository_path" text,
	"line_start" integer,
	"line_end" integer,
	"content_hash" varchar(128),
	"description" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "evidence_items_id_analysis_run_id_key" UNIQUE("id","analysis_run_id"),
	CONSTRAINT "evidence_items_line_start_check" CHECK ((line_start IS NULL) OR (line_start > 0)),
	CONSTRAINT "evidence_items_line_end_check" CHECK ((line_end IS NULL) OR (line_end > 0)),
	CONSTRAINT "evidence_items_check" CHECK ((line_start IS NULL) OR (line_end IS NULL) OR (line_end >= line_start))
);
--> statement-breakpoint
CREATE TABLE "change_impacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"analysis_run_id" uuid NOT NULL,
	"repository_id" uuid NOT NULL,
	"file_path" text NOT NULL,
	"old_file_path" text,
	"change_type" varchar(20) NOT NULL,
	"impact_type" varchar(50) NOT NULL,
	"affected_section" varchar(255),
	"rationale" text,
	"confidence" varchar(20),
	"evidence_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "change_impacts_change_type_check" CHECK ((change_type)::text = ANY ((ARRAY['added'::character varying, 'modified'::character varying, 'deleted'::character varying, 'renamed'::character varying])::text[])),
	CONSTRAINT "change_impacts_impact_type_check" CHECK ((impact_type)::text = ANY ((ARRAY['api'::character varying, 'database'::character varying, 'dependency'::character varying, 'configuration'::character varying, 'test'::character varying, 'documentation'::character varying, 'other'::character varying])::text[])),
	CONSTRAINT "change_impacts_confidence_check" CHECK ((confidence)::text = ANY ((ARRAY['high'::character varying, 'medium'::character varying, 'low'::character varying])::text[]))
);
--> statement-breakpoint
CREATE TABLE "documentation_drafts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"analysis_run_id" uuid NOT NULL,
	"draft_number" integer DEFAULT 1 NOT NULL,
	"content_markdown" text NOT NULL,
	"content_hash" varchar(128) NOT NULL,
	"generator_version" varchar(50),
	"status" varchar(20) DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documentation_drafts_id_analysis_run_id_key" UNIQUE("id","analysis_run_id"),
	CONSTRAINT "documentation_drafts_analysis_run_id_draft_number_key" UNIQUE("draft_number","analysis_run_id"),
	CONSTRAINT "documentation_drafts_draft_number_check" CHECK (draft_number > 0),
	CONSTRAINT "documentation_drafts_status_check" CHECK ((status)::text = ANY ((ARRAY['draft'::character varying, 'approved'::character varying, 'discarded'::character varying])::text[]))
);
--> statement-breakpoint
CREATE TABLE "documentation_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"repository_id" uuid NOT NULL,
	"analysis_run_id" uuid NOT NULL,
	"draft_id" uuid NOT NULL,
	"commit_id" uuid NOT NULL,
	"previous_snapshot_id" uuid,
	"snapshot_number" integer NOT NULL,
	"version_label" varchar(100),
	"ref_name" varchar(255),
	"content_markdown" text NOT NULL,
	"content_hash" varchar(128) NOT NULL,
	"verification_summary" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"published_by" uuid,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documentation_snapshots_repository_id_snapshot_number_key" UNIQUE("snapshot_number","repository_id"),
	CONSTRAINT "documentation_snapshots_repository_id_commit_id_content_has_key" UNIQUE("repository_id","content_hash","commit_id"),
	CONSTRAINT "documentation_snapshots_id_repository_id_key" UNIQUE("repository_id","id"),
	CONSTRAINT "documentation_snapshots_id_analysis_run_id_key" UNIQUE("id","analysis_run_id"),
	CONSTRAINT "documentation_snapshots_snapshot_number_check" CHECK (snapshot_number > 0)
);
--> statement-breakpoint
CREATE TABLE "documentation_claims" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"analysis_run_id" uuid NOT NULL,
	"snapshot_id" uuid,
	"section_name" varchar(255),
	"claim_text" text NOT NULL,
	"claim_type" varchar(20) NOT NULL,
	"confidence" varchar(20),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documentation_claims_id_analysis_run_id_key" UNIQUE("id","analysis_run_id"),
	CONSTRAINT "documentation_claims_claim_type_check" CHECK ((claim_type)::text = ANY ((ARRAY['observed'::character varying, 'inferred'::character varying, 'unknown'::character varying])::text[])),
	CONSTRAINT "documentation_claims_confidence_check" CHECK ((confidence)::text = ANY ((ARRAY['high'::character varying, 'medium'::character varying, 'low'::character varying])::text[]))
);
--> statement-breakpoint
CREATE TABLE "verification_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"analysis_run_id" uuid NOT NULL,
	"snapshot_id" uuid,
	"claim_id" uuid,
	"check_type" varchar(100) NOT NULL,
	"status" varchar(20) NOT NULL,
	"message" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"executed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "verification_checks_status_check" CHECK ((status)::text = ANY ((ARRAY['passed'::character varying, 'failed'::character varying, 'not_run'::character varying, 'inconclusive'::character varying])::text[]))
);
--> statement-breakpoint
CREATE TABLE "teams_channel_mappings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"repository_id" uuid NOT NULL,
	"integration_id" uuid NOT NULL,
	"team_id" varchar(255) NOT NULL,
	"team_name" varchar(255),
	"channel_id" varchar(255) NOT NULL,
	"channel_name" varchar(255),
	"is_enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "teams_channel_mappings_repository_id_channel_id_key" UNIQUE("repository_id","channel_id"),
	CONSTRAINT "teams_channel_mappings_id_repository_id_key" UNIQUE("repository_id","id")
);
--> statement-breakpoint
CREATE TABLE "notification_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"repository_id" uuid NOT NULL,
	"snapshot_id" uuid NOT NULL,
	"channel_mapping_id" uuid NOT NULL,
	"provider_message_id" varchar(255),
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"error_message" text,
	"idempotency_key" varchar(255) NOT NULL,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_deliveries_idempotency_key_key" UNIQUE("idempotency_key"),
	CONSTRAINT "notification_deliveries_status_check" CHECK ((status)::text = ANY ((ARRAY['pending'::character varying, 'sent'::character varying, 'failed'::character varying])::text[]))
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"actor_user_id" uuid,
	"action" varchar(100) NOT NULL,
	"entity_type" varchar(100) NOT NULL,
	"entity_id" uuid,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fact_evidence" (
	"analysis_run_id" uuid NOT NULL,
	"fact_id" uuid NOT NULL,
	"evidence_id" uuid NOT NULL,
	CONSTRAINT "fact_evidence_pkey" PRIMARY KEY("fact_id","evidence_id")
);
--> statement-breakpoint
CREATE TABLE "claim_evidence" (
	"analysis_run_id" uuid NOT NULL,
	"claim_id" uuid NOT NULL,
	"evidence_id" uuid NOT NULL,
	CONSTRAINT "claim_evidence_pkey" PRIMARY KEY("evidence_id","claim_id")
);
--> statement-breakpoint
CREATE TABLE "workspace_members" (
	"workspace_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" varchar(20) DEFAULT 'member' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workspace_members_pkey" PRIMARY KEY("workspace_id","user_id"),
	CONSTRAINT "workspace_members_role_check" CHECK ((role)::text = ANY ((ARRAY['owner'::character varying, 'admin'::character varying, 'member'::character varying])::text[]))
);
--> statement-breakpoint
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integrations" ADD CONSTRAINT "integrations_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integrations" ADD CONSTRAINT "integrations_connected_by_fkey" FOREIGN KEY ("connected_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repositories" ADD CONSTRAINT "repositories_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repositories" ADD CONSTRAINT "repositories_integration_id_workspace_id_fkey" FOREIGN KEY ("workspace_id","integration_id") REFERENCES "public"."integrations"("id","workspace_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repository_commits" ADD CONSTRAINT "repository_commits_repository_id_fkey" FOREIGN KEY ("repository_id") REFERENCES "public"."repositories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repository_refs" ADD CONSTRAINT "repository_refs_repository_id_fkey" FOREIGN KEY ("repository_id") REFERENCES "public"."repositories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repository_refs" ADD CONSTRAINT "repository_refs_latest_commit_id_repository_id_fkey" FOREIGN KEY ("repository_id","latest_commit_id") REFERENCES "public"."repository_commits"("id","repository_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_runs" ADD CONSTRAINT "analysis_runs_repository_id_fkey" FOREIGN KEY ("repository_id") REFERENCES "public"."repositories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_runs" ADD CONSTRAINT "analysis_runs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_runs" ADD CONSTRAINT "analysis_runs_target_commit_id_repository_id_fkey" FOREIGN KEY ("repository_id","target_commit_id") REFERENCES "public"."repository_commits"("id","repository_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_runs" ADD CONSTRAINT "analysis_runs_base_commit_id_repository_id_fkey" FOREIGN KEY ("repository_id","base_commit_id") REFERENCES "public"."repository_commits"("id","repository_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_steps" ADD CONSTRAINT "analysis_steps_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id") REFERENCES "public"."analysis_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analysis_facts" ADD CONSTRAINT "analysis_facts_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id") REFERENCES "public"."analysis_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_items" ADD CONSTRAINT "evidence_items_analysis_run_id_repository_id_fkey" FOREIGN KEY ("analysis_run_id","repository_id") REFERENCES "public"."analysis_runs"("id","repository_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence_items" ADD CONSTRAINT "evidence_items_commit_id_repository_id_fkey" FOREIGN KEY ("repository_id","commit_id") REFERENCES "public"."repository_commits"("id","repository_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_impacts" ADD CONSTRAINT "change_impacts_analysis_run_id_repository_id_fkey" FOREIGN KEY ("analysis_run_id","repository_id") REFERENCES "public"."analysis_runs"("id","repository_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_impacts" ADD CONSTRAINT "change_impacts_evidence_id_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id","evidence_id") REFERENCES "public"."evidence_items"("id","analysis_run_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documentation_drafts" ADD CONSTRAINT "documentation_drafts_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id") REFERENCES "public"."analysis_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documentation_snapshots" ADD CONSTRAINT "documentation_snapshots_published_by_fkey" FOREIGN KEY ("published_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documentation_snapshots" ADD CONSTRAINT "documentation_snapshots_analysis_run_id_repository_id_fkey" FOREIGN KEY ("repository_id","analysis_run_id") REFERENCES "public"."analysis_runs"("id","repository_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documentation_snapshots" ADD CONSTRAINT "documentation_snapshots_draft_id_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id","draft_id") REFERENCES "public"."documentation_drafts"("id","analysis_run_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documentation_snapshots" ADD CONSTRAINT "documentation_snapshots_commit_id_repository_id_fkey" FOREIGN KEY ("repository_id","commit_id") REFERENCES "public"."repository_commits"("id","repository_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documentation_snapshots" ADD CONSTRAINT "documentation_snapshots_previous_snapshot_id_repository_id_fkey" FOREIGN KEY ("repository_id","previous_snapshot_id") REFERENCES "public"."documentation_snapshots"("id","repository_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documentation_claims" ADD CONSTRAINT "documentation_claims_snapshot_id_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id","snapshot_id") REFERENCES "public"."documentation_snapshots"("id","analysis_run_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verification_checks" ADD CONSTRAINT "verification_checks_snapshot_id_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id","snapshot_id") REFERENCES "public"."documentation_snapshots"("id","analysis_run_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verification_checks" ADD CONSTRAINT "verification_checks_claim_id_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id","claim_id") REFERENCES "public"."documentation_claims"("id","analysis_run_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teams_channel_mappings" ADD CONSTRAINT "teams_channel_mappings_repository_id_workspace_id_fkey" FOREIGN KEY ("workspace_id","repository_id") REFERENCES "public"."repositories"("id","workspace_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teams_channel_mappings" ADD CONSTRAINT "teams_channel_mappings_integration_id_workspace_id_fkey" FOREIGN KEY ("workspace_id","integration_id") REFERENCES "public"."integrations"("id","workspace_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_snapshot_id_repository_id_fkey" FOREIGN KEY ("repository_id","snapshot_id") REFERENCES "public"."documentation_snapshots"("id","repository_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_channel_mapping_id_repository_id_fkey" FOREIGN KEY ("repository_id","channel_mapping_id") REFERENCES "public"."teams_channel_mappings"("id","repository_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fact_evidence" ADD CONSTRAINT "fact_evidence_fact_id_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id","fact_id") REFERENCES "public"."analysis_facts"("id","analysis_run_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fact_evidence" ADD CONSTRAINT "fact_evidence_evidence_id_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id","evidence_id") REFERENCES "public"."evidence_items"("id","analysis_run_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claim_evidence" ADD CONSTRAINT "claim_evidence_claim_id_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id","claim_id") REFERENCES "public"."documentation_claims"("id","analysis_run_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claim_evidence" ADD CONSTRAINT "claim_evidence_evidence_id_analysis_run_id_fkey" FOREIGN KEY ("analysis_run_id","evidence_id") REFERENCES "public"."evidence_items"("id","analysis_run_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_members" ADD CONSTRAINT "workspace_members_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_members" ADD CONSTRAINT "workspace_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_integrations_workspace" ON "integrations" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_repositories_workspace" ON "repositories" USING btree ("workspace_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_commits_repository" ON "repository_commits" USING btree ("repository_id" timestamptz_ops,"committed_at" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_refs_repository" ON "repository_refs" USING btree ("repository_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_analysis_repository" ON "analysis_runs" USING btree ("repository_id" timestamptz_ops,"created_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_analysis_status" ON "analysis_runs" USING btree ("status" text_ops);--> statement-breakpoint
CREATE INDEX "idx_analysis_steps_run" ON "analysis_steps" USING btree ("analysis_run_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_facts_run" ON "analysis_facts" USING btree ("analysis_run_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_evidence_run" ON "evidence_items" USING btree ("analysis_run_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_change_impacts_run" ON "change_impacts" USING btree ("analysis_run_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_snapshots_repository" ON "documentation_snapshots" USING btree ("repository_id" timestamptz_ops,"published_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_claims_snapshot" ON "documentation_claims" USING btree ("snapshot_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_verification_run" ON "verification_checks" USING btree ("analysis_run_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_verification_status" ON "verification_checks" USING btree ("status" text_ops);--> statement-breakpoint
CREATE INDEX "idx_notifications_snapshot" ON "notification_deliveries" USING btree ("snapshot_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_audit_workspace" ON "audit_logs" USING btree ("workspace_id" timestamptz_ops,"created_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_workspace_members_user" ON "workspace_members" USING btree ("user_id" uuid_ops);
*/