import { sql } from "drizzle-orm";
import {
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
import { users } from "./users";
import { workspaces } from "./workspaces";

export const integrations = pgTable(
  "integrations",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    workspaceId: uuid("workspace_id").notNull(),
    connectedBy: uuid("connected_by"),
    provider: varchar("provider", { length: 20 }).notNull(),
    baseUrl: varchar("base_url", { length: 500 }),
    providerAccountId: varchar("provider_account_id", { length: 255 }),
    accountLabel: varchar("account_label", { length: 255 }),
    accessTokenCiphertext: text("access_token_ciphertext"),
    refreshTokenCiphertext: text("refresh_token_ciphertext"),
    tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true, mode: "date" }),
    scopes: jsonb("scopes").$type<string[]>().default([]).notNull(),
    status: varchar("status", { length: 20 }).default("active").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_integrations_workspace").using("btree", table.workspaceId.asc().nullsLast()),
    foreignKey({
      columns: [table.workspaceId],
      foreignColumns: [workspaces.id],
      name: "integrations_workspace_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.connectedBy],
      foreignColumns: [users.id],
      name: "integrations_connected_by_fkey",
    }),
    unique("integrations_workspace_id_provider_provider_account_id_key").on(
      table.workspaceId,
      table.provider,
      table.providerAccountId
    ),
    unique("integrations_id_workspace_id_key").on(table.id, table.workspaceId),
    check(
      "integrations_provider_check",
      sql`(provider)::text = ANY ((ARRAY['github'::character varying, 'gitlab'::character varying, 'bitbucket'::character varying, 'microsoft'::character varying])::text[])`
    ),
    check(
      "integrations_status_check",
      sql`(status)::text = ANY ((ARRAY['active'::character varying, 'expired'::character varying, 'revoked'::character varying, 'error'::character varying])::text[])`
    ),
  ]
);
