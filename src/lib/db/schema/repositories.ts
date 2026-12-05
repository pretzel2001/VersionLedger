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
import { integrations } from "./integrations";
import { workspaces } from "./workspaces";

export const repositories = pgTable(
  "repositories",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    workspaceId: uuid("workspace_id").notNull(),
    integrationId: uuid("integration_id").notNull(),
    provider: varchar("provider", { length: 20 }).default("github").notNull(),
    externalRepositoryId: varchar("external_repository_id", { length: 255 }).notNull(),
    fullPath: varchar("full_path", { length: 500 }).notNull(),
    repositoryName: varchar("repository_name", { length: 255 }).notNull(),
    ownerName: varchar("owner_name", { length: 255 }).notNull(),
    webUrl: text("web_url"),
    description: text("description"),
    defaultBranch: varchar("default_branch", { length: 255 }),
    isPrivate: boolean("is_private").default(false).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_repositories_workspace").using("btree", table.workspaceId.asc().nullsLast()),
    index("idx_repositories_provider").using(
      "btree",
      table.workspaceId.asc().nullsLast(),
      table.provider.asc().nullsLast()
    ),
    foreignKey({
      columns: [table.workspaceId],
      foreignColumns: [workspaces.id],
      name: "repositories_workspace_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.integrationId, table.workspaceId],
      foreignColumns: [integrations.id, integrations.workspaceId],
      name: "repositories_integration_id_workspace_id_fkey",
    }),
    unique("repositories_workspace_provider_external_id_key").on(
      table.workspaceId,
      table.provider,
      table.externalRepositoryId
    ),
    unique("repositories_id_workspace_id_key").on(table.id, table.workspaceId),
    check(
      "repositories_provider_check",
      sql`(provider)::text = ANY ((ARRAY['github'::character varying, 'gitlab'::character varying, 'bitbucket'::character varying])::text[])`
    ),
  ]
);

export const repositoryCommits = pgTable(
  "repository_commits",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    repositoryId: uuid("repository_id").notNull(),
    sha: varchar("sha", { length: 64 }).notNull(),
    commitMessage: text("commit_message"),
    authorName: varchar("author_name", { length: 255 }),
    authorEmail: varchar("author_email", { length: 255 }),
    committedAt: timestamp("committed_at", { withTimezone: true, mode: "date" }),
    fetchedAt: timestamp("fetched_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_commits_repository").using(
      "btree",
      table.repositoryId.asc().nullsLast(),
      table.committedAt.desc().nullsLast()
    ),
    foreignKey({
      columns: [table.repositoryId],
      foreignColumns: [repositories.id],
      name: "repository_commits_repository_id_fkey",
    }).onDelete("cascade"),
    unique("repository_commits_repository_id_sha_key").on(table.repositoryId, table.sha),
    unique("repository_commits_id_repository_id_key").on(table.id, table.repositoryId),
    check("repository_commits_sha_check", sql`length((sha)::text) = ANY (ARRAY[40, 64])`),
  ]
);

export const repositoryRefs = pgTable(
  "repository_refs",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    repositoryId: uuid("repository_id").notNull(),
    refName: varchar("ref_name", { length: 255 }).notNull(),
    refType: varchar("ref_type", { length: 20 }).notNull(),
    latestCommitId: uuid("latest_commit_id"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("idx_refs_repository").using("btree", table.repositoryId.asc().nullsLast()),
    foreignKey({
      columns: [table.repositoryId],
      foreignColumns: [repositories.id],
      name: "repository_refs_repository_id_fkey",
    }).onDelete("cascade"),
    foreignKey({
      columns: [table.latestCommitId, table.repositoryId],
      foreignColumns: [repositoryCommits.id, repositoryCommits.repositoryId],
      name: "repository_refs_latest_commit_id_repository_id_fkey",
    }),
    unique("repository_refs_repository_id_ref_type_ref_name_key").on(
      table.repositoryId,
      table.refType,
      table.refName
    ),
    check(
      "repository_refs_ref_type_check",
      sql`(ref_type)::text = ANY ((ARRAY['branch'::character varying, 'tag'::character varying])::text[])`
    ),
  ]
);
