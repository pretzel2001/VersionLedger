import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { analysisRuns } from "./analysis";
import { evidenceItems } from "./evidence";
import { repositoryCommits } from "./repositories";
import { users } from "./users";

export const documentationDrafts = pgTable(
  "documentation_drafts",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    analysisRunId: uuid("analysis_run_id").notNull(),
    draftNumber: integer("draft_number").default(1).notNull(),
    contentMarkdown: text("content_markdown").notNull(),
    contentHash: varchar("content_hash", { length: 128 }).notNull(),
    generatorVersion: varchar("generator_version", { length: 50 }),
    status: varchar("status", { length: 20 }).default("draft").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.analysisRunId],
      foreignColumns: [analysisRuns.id],
      name: "documentation_drafts_analysis_run_id_fkey",
    }).onDelete("cascade"),
    unique("documentation_drafts_analysis_run_id_draft_number_key").on(
      table.analysisRunId,
      table.draftNumber
    ),
    unique("documentation_drafts_id_analysis_run_id_key").on(
      table.id,
      table.analysisRunId
    ),
    check("documentation_drafts_draft_number_check", sql`draft_number > 0`),
    check(
      "documentation_drafts_status_check",
      sql`(status)::text = ANY ((ARRAY['draft'::character varying, 'approved'::character varying, 'discarded'::character varying])::text[])`
    ),
  ]
);

export const documentationSnapshots = pgTable(
  "documentation_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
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
    verificationSummary: jsonb("verification_summary")
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    publishedBy: uuid("published_by"),
    publishedAt: timestamp("published_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_snapshots_repository").using(
      "btree",
      table.repositoryId.asc().nullsLast(),
      table.publishedAt.desc().nullsLast()
    ),
    foreignKey({
      columns: [table.publishedBy],
      foreignColumns: [users.id],
      name: "documentation_snapshots_published_by_fkey",
    }),
    foreignKey({
      columns: [table.analysisRunId, table.repositoryId],
      foreignColumns: [analysisRuns.id, analysisRuns.repositoryId],
      name: "documentation_snapshots_analysis_run_id_repository_id_fkey",
    }),
    foreignKey({
      columns: [table.draftId, table.analysisRunId],
      foreignColumns: [documentationDrafts.id, documentationDrafts.analysisRunId],
      name: "documentation_snapshots_draft_id_analysis_run_id_fkey",
    }),
    foreignKey({
      columns: [table.commitId, table.repositoryId],
      foreignColumns: [repositoryCommits.id, repositoryCommits.repositoryId],
      name: "documentation_snapshots_commit_id_repository_id_fkey",
    }),
    foreignKey({
      columns: [table.previousSnapshotId, table.repositoryId],
      foreignColumns: [table.id, table.repositoryId],
      name: "documentation_snapshots_previous_snapshot_id_repository_id_fkey",
    }),
    unique("documentation_snapshots_repository_id_snapshot_number_key").on(
      table.repositoryId,
      table.snapshotNumber
    ),
    unique("documentation_snapshots_repository_id_commit_id_content_has_key").on(
      table.repositoryId,
      table.commitId,
      table.contentHash
    ),
    unique("documentation_snapshots_id_repository_id_key").on(
      table.id,
      table.repositoryId
    ),
    unique("documentation_snapshots_id_analysis_run_id_key").on(
      table.id,
      table.analysisRunId
    ),
    check("documentation_snapshots_snapshot_number_check", sql`snapshot_number > 0`),
  ]
);

export const documentationClaims = pgTable(
  "documentation_claims",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    analysisRunId: uuid("analysis_run_id").notNull(),
    snapshotId: uuid("snapshot_id"),
    sectionName: varchar("section_name", { length: 255 }),
    claimText: text("claim_text").notNull(),
    claimType: varchar("claim_type", { length: 20 }).notNull(),
    confidence: varchar("confidence", { length: 20 }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_claims_snapshot").using("btree", table.snapshotId.asc().nullsLast()),
    foreignKey({
      columns: [table.snapshotId, table.analysisRunId],
      foreignColumns: [documentationSnapshots.id, documentationSnapshots.analysisRunId],
      name: "documentation_claims_snapshot_id_analysis_run_id_fkey",
    }),
    unique("documentation_claims_id_analysis_run_id_key").on(
      table.id,
      table.analysisRunId
    ),
    check(
      "documentation_claims_claim_type_check",
      sql`(claim_type)::text = ANY ((ARRAY['observed'::character varying, 'inferred'::character varying, 'unknown'::character varying])::text[])`
    ),
    check(
      "documentation_claims_confidence_check",
      sql`(confidence)::text = ANY ((ARRAY['high'::character varying, 'medium'::character varying, 'low'::character varying])::text[])`
    ),
  ]
);

export const claimEvidence = pgTable(
  "claim_evidence",
  {
    analysisRunId: uuid("analysis_run_id").notNull(),
    claimId: uuid("claim_id").notNull(),
    evidenceId: uuid("evidence_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.claimId, table.analysisRunId],
      foreignColumns: [documentationClaims.id, documentationClaims.analysisRunId],
      name: "claim_evidence_claim_id_analysis_run_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.evidenceId, table.analysisRunId],
      foreignColumns: [evidenceItems.id, evidenceItems.analysisRunId],
      name: "claim_evidence_evidence_id_analysis_run_id_fkey",
    }).onDelete("cascade"),
    primaryKey({
      columns: [table.claimId, table.evidenceId],
      name: "claim_evidence_pkey",
    }),
  ]
);
