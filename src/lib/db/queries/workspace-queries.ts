import "server-only";

import { and, desc, eq, isNotNull } from "drizzle-orm";
import { db } from "../index";
import {
  auditLogs,
  integrations,
  users,
  workspaceMembers,
  workspaces,
} from "../schema";

export async function getUserById(userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return user ?? null;
}

export async function getUserByEmail(email: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email.toLowerCase()))
    .limit(1);
  return user ?? null;
}

export async function upsertUser(input: {
  email: string;
  displayName?: string | null;
  authProviderSubject?: string | null;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const [user] = await db
    .insert(users)
    .values({
      email: normalizedEmail,
      displayName: input.displayName ?? null,
      authProviderSubject: input.authProviderSubject ?? null,
    })
    .onConflictDoUpdate({
      target: users.email,
      set: {
        displayName: input.displayName ?? undefined,
        authProviderSubject: input.authProviderSubject ?? undefined,
      },
    })
    .returning();
  return user;
}

export async function getWorkspacesForUser(userId: string) {
  const rows = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      ownerUserId: workspaces.ownerUserId,
      role: workspaceMembers.role,
      createdAt: workspaces.createdAt,
      updatedAt: workspaces.updatedAt,
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(eq(workspaceMembers.userId, userId))
    .orderBy(desc(workspaces.createdAt));

  return rows;
}

export async function getWorkspaceMembership(workspaceId: string, userId: string) {
  const [membership] = await db
    .select()
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, userId)
      )
    )
    .limit(1);

  return membership ?? null;
}

export async function createWorkspaceWithOwner(input: {
  name: string;
  ownerUserId: string;
}) {
  return db.transaction(async (tx) => {
    const [workspace] = await tx
      .insert(workspaces)
      .values({
        name: input.name,
        ownerUserId: input.ownerUserId,
      })
      .returning();

    await tx.insert(workspaceMembers).values({
      workspaceId: workspace.id,
      userId: input.ownerUserId,
      role: "owner",
    });

    return workspace;
  });
}

export async function updateWorkspaceName(workspaceId: string, name: string) {
  const [workspace] = await db
    .update(workspaces)
    .set({ name })
    .where(eq(workspaces.id, workspaceId))
    .returning();
  return workspace ?? null;
}

export async function listSafeIntegrationsForWorkspace(workspaceId: string) {
  return db
    .select({
      id: integrations.id,
      workspaceId: integrations.workspaceId,
      provider: integrations.provider,
      baseUrl: integrations.baseUrl,
      providerAccountId: integrations.providerAccountId,
      accountLabel: integrations.accountLabel,
      tokenExpiresAt: integrations.tokenExpiresAt,
      scopes: integrations.scopes,
      status: integrations.status,
      createdAt: integrations.createdAt,
      updatedAt: integrations.updatedAt,
    })
    .from(integrations)
    .where(eq(integrations.workspaceId, workspaceId))
    .orderBy(desc(integrations.updatedAt));
}

export async function getIntegrationByIdForWorkspace(
  integrationId: string,
  workspaceId: string
) {
  const [integration] = await db
    .select()
    .from(integrations)
    .where(
      and(
        eq(integrations.id, integrationId),
        eq(integrations.workspaceId, workspaceId)
      )
    )
    .limit(1);

  return integration ?? null;
}

export async function getActiveIntegrationByProvider(
  workspaceId: string,
  provider: "github" | "gitlab" | "bitbucket" | "microsoft"
) {
  const [withToken] = await db
    .select()
    .from(integrations)
    .where(
      and(
        eq(integrations.workspaceId, workspaceId),
        eq(integrations.provider, provider),
        eq(integrations.status, "active"),
        isNotNull(integrations.accessTokenCiphertext)
      )
    )
    .orderBy(desc(integrations.updatedAt))
    .limit(1);

  if (withToken) return withToken;

  const [integration] = await db
    .select()
    .from(integrations)
    .where(
      and(
        eq(integrations.workspaceId, workspaceId),
        eq(integrations.provider, provider),
        eq(integrations.status, "active")
      )
    )
    .orderBy(desc(integrations.updatedAt))
    .limit(1);

  return integration ?? null;
}

export async function upsertIntegration(input: {
  workspaceId: string;
  connectedBy: string | null;
  provider: "github" | "gitlab" | "bitbucket" | "microsoft";
  baseUrl?: string | null;
  providerAccountId: string;
  accountLabel: string | null;
  accessTokenCiphertext: string | null;
  refreshTokenCiphertext?: string | null;
  tokenExpiresAt?: Date | null;
  scopes: string[];
  status?: "active" | "expired" | "revoked" | "error";
}) {
  const [row] = await db
    .insert(integrations)
    .values({
      workspaceId: input.workspaceId,
      connectedBy: input.connectedBy,
      provider: input.provider,
      baseUrl: input.baseUrl ?? null,
      providerAccountId: input.providerAccountId,
      accountLabel: input.accountLabel,
      accessTokenCiphertext: input.accessTokenCiphertext,
      refreshTokenCiphertext: input.refreshTokenCiphertext ?? null,
      tokenExpiresAt: input.tokenExpiresAt ?? null,
      scopes: input.scopes,
      status: input.status ?? "active",
    })
    .onConflictDoUpdate({
      target: [
        integrations.workspaceId,
        integrations.provider,
        integrations.providerAccountId,
      ],
      set: {
        connectedBy: input.connectedBy,
        baseUrl: input.baseUrl ?? undefined,
        accountLabel: input.accountLabel,
        accessTokenCiphertext: input.accessTokenCiphertext,
        refreshTokenCiphertext: input.refreshTokenCiphertext ?? null,
        tokenExpiresAt: input.tokenExpiresAt ?? null,
        scopes: input.scopes,
        status: input.status ?? "active",
      },
    })
    .returning({
      id: integrations.id,
      workspaceId: integrations.workspaceId,
      provider: integrations.provider,
      baseUrl: integrations.baseUrl,
      providerAccountId: integrations.providerAccountId,
      accountLabel: integrations.accountLabel,
      scopes: integrations.scopes,
      status: integrations.status,
      createdAt: integrations.createdAt,
      updatedAt: integrations.updatedAt,
    });

  return row;
}

export async function createAuditLog(input: {
  workspaceId: string;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
}) {
  const [row] = await db
    .insert(auditLogs)
    .values({
      workspaceId: input.workspaceId,
      actorUserId: input.actorUserId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      details: input.details ?? {},
    })
    .returning();

  return row;
}

export async function listAuditLogsForWorkspace(workspaceId: string, limit = 30) {
  return db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.workspaceId, workspaceId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}
