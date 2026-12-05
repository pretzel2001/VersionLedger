import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { documentationClaims, documentationSnapshots } from "./documentation";

export const verificationChecks = pgTable(
  "verification_checks",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    analysisRunId: uuid("analysis_run_id").notNull(),
    snapshotId: uuid("snapshot_id"),
    claimId: uuid("claim_id"),
    checkType: varchar("check_type", { length: 100 }).notNull(),
    status: varchar("status", { length: 20 }).notNull(),
    message: text("message"),
    details: jsonb("details").$type<Record<string, unknown>>().default({}).notNull(),
    executedAt: timestamp("executed_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_verification_run").using("btree", table.analysisRunId.asc().nullsLast()),
    index("idx_verification_status").using("btree", table.status.asc().nullsLast()),
    foreignKey({
      columns: [table.snapshotId, table.analysisRunId],
      foreignColumns: [documentationSnapshots.id, documentationSnapshots.analysisRunId],
      name: "verification_checks_snapshot_id_analysis_run_id_fkey",
    }),
    foreignKey({
      columns: [table.claimId, table.analysisRunId],
      foreignColumns: [documentationClaims.id, documentationClaims.analysisRunId],
      name: "verification_checks_claim_id_analysis_run_id_fkey",
    }),
    check(
      "verification_checks_status_check",
      sql`(status)::text = ANY ((ARRAY['passed'::character varying, 'failed'::character varying, 'not_run'::character varying, 'inconclusive'::character varying])::text[])`
    ),
  ]
);
