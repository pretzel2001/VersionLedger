import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { repositories, repositoryCommits } from "./repositories";
import { users } from "./users";

export const analysisRuns = pgTable(
  "analysis_runs",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    repositoryId: uuid("repository_id").notNull(),
    targetCommitId: uuid("target_commit_id").notNull(),
    baseCommitId: uuid("base_commit_id"),
    createdBy: uuid("created_by"),
    status: varchar("status", { length: 30 }).default("queued").notNull(),
    currentStep: varchar("current_step", { length: 100 }),
    errorSummary: text("error_summary"),
    idempotencyKey: varchar("idempotency_key", { length: 255 }),
    startedAt: timestamp("started_at", { withTimezone: true, mode: "date" }),
    completedAt: timestamp("completed_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_analysis_repository").using(
      "btree",
      table.repositoryId.asc().nullsLast(),
      table.createdAt.desc().nullsLast()
    ),
    index("idx_analysis_status").using("btree", table.status.asc().nullsLast()),
    foreignKey({
      columns: [table.repositoryId],
      foreignColumns: [repositories.id],
      name: "analysis_runs_repository_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.createdBy],
      foreignColumns: [users.id],
      name: "analysis_runs_created_by_fkey",
    }),
    foreignKey({
      columns: [table.targetCommitId, table.repositoryId],
      foreignColumns: [repositoryCommits.id, repositoryCommits.repositoryId],
      name: "analysis_runs_target_commit_id_repository_id_fkey",
    }),
    foreignKey({
      columns: [table.baseCommitId, table.repositoryId],
      foreignColumns: [repositoryCommits.id, repositoryCommits.repositoryId],
      name: "analysis_runs_base_commit_id_repository_id_fkey",
    }),
    unique("analysis_runs_id_repository_id_key").on(table.id, table.repositoryId),
    unique("analysis_runs_repository_id_idempotency_key_key").on(
      table.repositoryId,
      table.idempotencyKey
    ),
    check(
      "analysis_runs_status_check",
      sql`(status)::text = ANY ((ARRAY['queued'::character varying, 'running'::character varying, 'awaiting_review'::character varying, 'completed'::character varying, 'partial'::character varying, 'failed'::character varying, 'cancelled'::character varying])::text[])`
    ),
  ]
);

export const analysisSteps = pgTable(
  "analysis_steps",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    analysisRunId: uuid("analysis_run_id").notNull(),
    stepKey: varchar("step_key", { length: 100 }).notNull(),
    status: varchar("status", { length: 20 }).default("pending").notNull(),
    inputSummary: jsonb("input_summary")
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    outputSummary: jsonb("output_summary")
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    errorMessage: text("error_message"),
    startedAt: timestamp("started_at", { withTimezone: true, mode: "date" }),
    completedAt: timestamp("completed_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_analysis_steps_run").using("btree", table.analysisRunId.asc().nullsLast()),
    foreignKey({
      columns: [table.analysisRunId],
      foreignColumns: [analysisRuns.id],
      name: "analysis_steps_analysis_run_id_fkey",
    }).onDelete("cascade"),
    unique("analysis_steps_analysis_run_id_step_key_key").on(
      table.analysisRunId,
      table.stepKey
    ),
    check(
      "analysis_steps_status_check",
      sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'running'::character varying, 'completed'::character varying, 'failed'::character varying, 'skipped'::character varying])::text[])`
    ),
  ]
);

export const analysisFacts = pgTable(
  "analysis_facts",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    analysisRunId: uuid("analysis_run_id").notNull(),
    category: varchar("category", { length: 100 }).notNull(),
    subject: varchar("subject", { length: 255 }),
    statement: text("statement").notNull(),
    confidence: varchar("confidence", { length: 20 }).notNull(),
    isInference: boolean("is_inference").default(false).notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_facts_run").using("btree", table.analysisRunId.asc().nullsLast()),
    foreignKey({
      columns: [table.analysisRunId],
      foreignColumns: [analysisRuns.id],
      name: "analysis_facts_analysis_run_id_fkey",
    }).onDelete("cascade"),
    unique("analysis_facts_id_analysis_run_id_key").on(table.id, table.analysisRunId),
    check(
      "analysis_facts_confidence_check",
      sql`(confidence)::text = ANY ((ARRAY['high'::character varying, 'medium'::character varying, 'low'::character varying])::text[])`
    ),
  ]
);
