import "server-only";

import {
  createNotificationDelivery,
  getNotificationDeliveryByIdempotencyKey,
  getTeamsMappingForRepository,
  updateNotificationDeliveryStatus,
} from "../../db/queries/verification-queries";
import {
  createAuditLog,
  getIntegrationByIdForWorkspace,
} from "../../db/queries/workspace-queries";
import { sendTeamsChannelMessage } from "../../microsoft-graph/teams";
import { decryptSecret } from "../../security/encryption";
import { ConflictError, NotFoundError } from "../../shared/errors";
import { createAgentResult } from "../contracts";

export async function runTeamsDistributionSkill(input: {
  workspaceId: string;
  userId: string;
  repositoryId: string;
  repositoryFullName: string;
  snapshotId: string;
  versionLabel: string;
  commitSha: string;
  verificationSummary: Record<string, unknown>;
  channelMappingId: string;
  idempotencyKey: string;
}) {
  const existing = await getNotificationDeliveryByIdempotencyKey(input.idempotencyKey);
  if (existing && existing.status === "sent") {
    return createAgentResult("completed", existing);
  }

  const mapping = await getTeamsMappingForRepository(
    input.repositoryId,
    input.channelMappingId
  );
  if (!mapping || !mapping.isEnabled) {
    throw new NotFoundError("Enabled Teams channel mapping not found for repository");
  }

  const integration = await getIntegrationByIdForWorkspace(
    mapping.integrationId,
    input.workspaceId
  );
  if (!integration || integration.provider !== "microsoft" || !integration.accessTokenCiphertext) {
    throw new ConflictError("Active Microsoft integration with access token is required");
  }

  const delivery =
    existing ??
    (await createNotificationDelivery({
      repositoryId: input.repositoryId,
      snapshotId: input.snapshotId,
      channelMappingId: mapping.id,
      idempotencyKey: input.idempotencyKey,
    }));

  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const snapshotUrl = `${appUrl}/documentation/${input.snapshotId}`;

  try {
    const token = decryptSecret(integration.accessTokenCiphertext);
    const sent = await sendTeamsChannelMessage({
      accessToken: token,
      teamId: mapping.teamId,
      channelId: mapping.channelId,
      repositoryFullName: input.repositoryFullName,
      versionLabel: input.versionLabel,
      commitSha: input.commitSha,
      snapshotUrl,
      verificationSummary: input.verificationSummary,
    });

    const updated = await updateNotificationDeliveryStatus(delivery.id, {
      status: "sent",
      providerMessageId: sent.id,
      sentAt: new Date(),
    });

    await createAuditLog({
      workspaceId: input.workspaceId,
      actorUserId: input.userId,
      action: "teams.notification_sent",
      entityType: "notification_delivery",
      entityId: delivery.id,
      details: {
        snapshotId: input.snapshotId,
        channelMappingId: mapping.id,
        providerMessageId: sent.id,
      },
    });

    return createAgentResult("completed", updated);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Teams send failed";
    await updateNotificationDeliveryStatus(delivery.id, {
      status: "failed",
      errorMessage: message,
    });
    return createAgentResult("failed", delivery, [], [message]);
  }
}
