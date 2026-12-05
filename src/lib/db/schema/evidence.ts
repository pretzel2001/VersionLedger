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
import { analysisFacts, analysisRuns } from "./analysis";
import { repositoryCommits } from "./repositories";

export const evidenceItems = pgTable(
  "evidence_items",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    analysisRunId: uuid("analysis_run_id").notNull(),
    repositoryId: uuid("repository_id").notNull(),
    commitId: uuid("commit_id").notNull(),
    evidenceType: varchar("evidence_type", { length: 50 }).notNull(),
    repositoryPath: text("repository_path"),
    lineStart: integer("line_start"),
    lineEnd: integer("line_end"),
    contentHash: varchar("content_hash", { length: 128 }),
    description: text("description"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_evidence_run").using("btree", table.analysisRunId.asc().nullsLast()),
    foreignKey({
      columns: [table.analysisRunId, table.repositoryId],
      foreignColumns: [analysisRuns.id, analysisRuns.repositoryId],
      name: "evidence_items_analysis_run_id_repository_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.commitId, table.repositoryId],
      foreignColumns: [repositoryCommits.id, repositoryCommits.repositoryId],
      name: "evidence_items_commit_id_repository_id_fkey",
    }),
    unique("evidence_items_id_analysis_run_id_key").on(table.id, table.analysisRunId),
    check("evidence_items_line_start_check", sql`(line_start IS NULL) OR (line_start > 0)`),
    check("evidence_items_line_end_check", sql`(line_end IS NULL) OR (line_end > 0)`),
    check(
      "evidence_items_check",
      sql`(line_start IS NULL) OR (line_end IS NULL) OR (line_end >= line_start)`
    ),
  ]
);

export const factEvidence = pgTable(
  "fact_evidence",
  {
    analysisRunId: uuid("analysis_run_id").notNull(),
    factId: uuid("fact_id").notNull(),
    evidenceId: uuid("evidence_id").notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.factId, table.analysisRunId],
      foreignColumns: [analysisFacts.id, analysisFacts.analysisRunId],
      name: "fact_evidence_fact_id_analysis_run_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.evidenceId, table.analysisRunId],
      foreignColumns: [evidenceItems.id, evidenceItems.analysisRunId],
      name: "fact_evidence_evidence_id_analysis_run_id_fkey",
    }).onDelete("cascade"),
    primaryKey({
      columns: [table.factId, table.evidenceId],
      name: "fact_evidence_pkey",
    }),
  ]
);

export const changeImpacts = pgTable(
  "change_impacts",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    analysisRunId: uuid("analysis_run_id").notNull(),
    repositoryId: uuid("repository_id").notNull(),
    filePath: text("file_path").notNull(),
    oldFilePath: text("old_file_path"),
    changeType: varchar("change_type", { length: 20 }).notNull(),
    impactType: varchar("impact_type", { length: 50 }).notNull(),
    affectedSection: varchar("affected_section", { length: 255 }),
    rationale: text("rationale"),
    confidence: varchar("confidence", { length: 20 }),
    evidenceId: uuid("evidence_id"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_change_impacts_run").using("btree", table.analysisRunId.asc().nullsLast()),
    foreignKey({
      columns: [table.analysisRunId, table.repositoryId],
      foreignColumns: [analysisRuns.id, analysisRuns.repositoryId],
      name: "change_impacts_analysis_run_id_repository_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.evidenceId, table.analysisRunId],
      foreignColumns: [evidenceItems.id, evidenceItems.analysisRunId],
      name: "change_impacts_evidence_id_analysis_run_id_fkey",
    }),
    check(
      "change_impacts_change_type_check",
      sql`(change_type)::text = ANY ((ARRAY['added'::character varying, 'modified'::character varying, 'deleted'::character varying, 'renamed'::character varying])::text[])`
    ),
    check(
      "change_impacts_impact_type_check",
      sql`(impact_type)::text = ANY ((ARRAY['api'::character varying, 'database'::character varying, 'dependency'::character varying, 'configuration'::character varying, 'test'::character varying, 'documentation'::character varying, 'other'::character varying])::text[])`
    ),
    check(
      "change_impacts_confidence_check",
      sql`(confidence)::text = ANY ((ARRAY['high'::character varying, 'medium'::character varying, 'low'::character varying])::text[])`
    ),
  ]
);
