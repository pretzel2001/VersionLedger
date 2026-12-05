import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { db } from "../index";
import {
  notificationDeliveries,
  teamsChannelMappings,
  verificationChecks,
} from "../schema";

export async function listVerificationChecksByRun(analysisRunId: string) {
  return db
    .select()
    .from(verificationChecks)
    .where(eq(verificationChecks.analysisRunId, analysisRunId))
    .orderBy(verificationChecks.executedAt);
}

export async function replaceVerificationChecksForRun(
  analysisRunId: string,
  checks: Array<{
    checkType: string;
    status: "passed" | "failed" | "not_run" | "inconclusive";
    message: string;
    details?: Record<string, unknown>;
    snapshotId?: string | null;
    claimId?: string | null;
  }>
) {
  return db.transaction(async (tx) => {
    await tx
      .delete(verificationChecks)
      .where(eq(verificationChecks.analysisRunId, analysisRunId));

    if (checks.length === 0) return [];

    return tx
      .insert(verificationChecks)
      .values(
        checks.map((c) => ({
          analysisRunId,
          snapshotId: c.snapshotId ?? null,
          claimId: c.claimId ?? null,
          checkType: c.checkType,
          status: c.status,
          message: c.message,
          details: c.details ?? {},
        }))
      )
      .returning();
  });
}

export async function listTeamsMappingsForWorkspace(workspaceId: string) {
  return db
    .select()
    .from(teamsChannelMappings)
    .where(eq(teamsChannelMappings.workspaceId, workspaceId))
    .orderBy(desc(teamsChannelMappings.updatedAt));
}

export async function getTeamsMappingForRepository(
  repositoryId: string,
  mappingId: string
) {
  const [mapping] = await db
    .select()
    .from(teamsChannelMappings)
    .where(
      and(
        eq(teamsChannelMappings.id, mappingId),
        eq(teamsChannelMappings.repositoryId, repositoryId)
      )
    )
    .limit(1);

  return mapping ?? null;
}

export async function upsertTeamsChannelMapping(input: {
  workspaceId: string;
  repositoryId: string;
  integrationId: string;
  teamId: string;
  teamName?: string | null;
  channelId: string;
  channelName?: string | null;
  isEnabled?: boolean;
}) {
  const [row] = await db
    .insert(teamsChannelMappings)
    .values({
      workspaceId: input.workspaceId,
      repositoryId: input.repositoryId,
      integrationId: input.integrationId,
      teamId: input.teamId,
      teamName: input.teamName ?? null,
      channelId: input.channelId,
      channelName: input.channelName ?? null,
      isEnabled: input.isEnabled ?? true,
    })
    .onConflictDoUpdate({
      target: [teamsChannelMappings.repositoryId, teamsChannelMappings.channelId],
      set: {
        integrationId: input.integrationId,
        teamId: input.teamId,
        teamName: input.teamName ?? null,
        channelName: input.channelName ?? null,
        isEnabled: input.isEnabled ?? true,
      },
    })
    .returning();

  return row;
}

export async function listNotificationDeliveriesForSnapshot(snapshotId: string) {
  return db
    .select()
    .from(notificationDeliveries)
    .where(eq(notificationDeliveries.snapshotId, snapshotId))
    .orderBy(desc(notificationDeliveries.createdAt));
}

export async function getNotificationDeliveryByIdempotencyKey(idempotencyKey: string) {
  const [row] = await db
    .select()
    .from(notificationDeliveries)
    .where(eq(notificationDeliveries.idempotencyKey, idempotencyKey))
    .limit(1);

  return row ?? null;
}

export async function createNotificationDelivery(input: {
  repositoryId: string;
  snapshotId: string;
  channelMappingId: string;
  idempotencyKey: string;
}) {
  const [row] = await db
    .insert(notificationDeliveries)
    .values({
      repositoryId: input.repositoryId,
      snapshotId: input.snapshotId,
      channelMappingId: input.channelMappingId,
      idempotencyKey: input.idempotencyKey,
      status: "pending",
    })
    .returning();

  return row;
}

export async function updateNotificationDeliveryStatus(
  deliveryId: string,
  patch: {
    status: "pending" | "sent" | "failed";
    providerMessageId?: string | null;
    errorMessage?: string | null;
    sentAt?: Date | null;
  }
) {
  const [row] = await db
    .update(notificationDeliveries)
    .set(patch)
    .where(eq(notificationDeliveries.id, deliveryId))
    .returning();

  return row ?? null;
}
