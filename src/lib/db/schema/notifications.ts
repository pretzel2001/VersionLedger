import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { documentationSnapshots } from "./documentation";
import { integrations } from "./integrations";
import { repositories } from "./repositories";

export const teamsChannelMappings = pgTable(
  "teams_channel_mappings",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    workspaceId: uuid("workspace_id").notNull(),
    repositoryId: uuid("repository_id").notNull(),
    integrationId: uuid("integration_id").notNull(),
    teamId: varchar("team_id", { length: 255 }).notNull(),
    teamName: varchar("team_name", { length: 255 }),
    channelId: varchar("channel_id", { length: 255 }).notNull(),
    channelName: varchar("channel_name", { length: 255 }),
    isEnabled: boolean("is_enabled").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.repositoryId, table.workspaceId],
      foreignColumns: [repositories.id, repositories.workspaceId],
      name: "teams_channel_mappings_repository_id_workspace_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.integrationId, table.workspaceId],
      foreignColumns: [integrations.id, integrations.workspaceId],
      name: "teams_channel_mappings_integration_id_workspace_id_fkey",
    }),
    unique("teams_channel_mappings_repository_id_channel_id_key").on(
      table.repositoryId,
      table.channelId
    ),
    unique("teams_channel_mappings_id_repository_id_key").on(
      table.id,
      table.repositoryId
    ),
  ]
);

export const notificationDeliveries = pgTable(
  "notification_deliveries",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    repositoryId: uuid("repository_id").notNull(),
    snapshotId: uuid("snapshot_id").notNull(),
    channelMappingId: uuid("channel_mapping_id").notNull(),
    providerMessageId: varchar("provider_message_id", { length: 255 }),
    status: varchar("status", { length: 20 }).default("pending").notNull(),
    errorMessage: text("error_message"),
    idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_notifications_snapshot").using("btree", table.snapshotId.asc().nullsLast()),
    foreignKey({
      columns: [table.snapshotId, table.repositoryId],
      foreignColumns: [documentationSnapshots.id, documentationSnapshots.repositoryId],
      name: "notification_deliveries_snapshot_id_repository_id_fkey",
    }),
    foreignKey({
      columns: [table.channelMappingId, table.repositoryId],
      foreignColumns: [teamsChannelMappings.id, teamsChannelMappings.repositoryId],
      name: "notification_deliveries_channel_mapping_id_repository_id_fkey",
    }),
    unique("notification_deliveries_idempotency_key_key").on(table.idempotencyKey),
    check(
      "notification_deliveries_status_check",
      sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'sent'::character varying, 'failed'::character varying])::text[])`
    ),
  ]
);
