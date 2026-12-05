import { NextResponse } from "next/server";
import { requireRepositoryAccess, requireWorkspaceAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import {
  listTeamsMappingsForWorkspace,
  upsertTeamsChannelMapping,
} from "@/lib/db/queries/verification-queries";
import {
  createAuditLog,
  getActiveIntegrationByProvider,
  getIntegrationByIdForWorkspace,
  listSafeIntegrationsForWorkspace,
  upsertIntegration,
} from "@/lib/db/queries/workspace-queries";
import { encryptSecret } from "@/lib/security/encryption";
import {
  connectTeamsSchema,
  createTeamsMappingSchema,
} from "@/lib/security/validation";
import { ConflictError, toErrorResponse } from "@/lib/shared/errors";

export async function GET() {
  try {
    const session = await requireSession();
    await requireWorkspaceAccess(session.userId, session.workspaceId);
    const [integrations, mappings] = await Promise.all([
      listSafeIntegrationsForWorkspace(session.workspaceId),
      listTeamsMappingsForWorkspace(session.workspaceId),
    ]);
    return NextResponse.json({
      integrations: integrations.filter((i) => i.provider === "microsoft"),
      mappings,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    await requireWorkspaceAccess(session.userId, session.workspaceId);

    const body = connectTeamsSchema.parse(await request.json());
    const integration = await upsertIntegration({
      workspaceId: session.workspaceId,
      connectedBy: session.userId,
      provider: "microsoft",
      providerAccountId: body.providerAccountId ?? `ms-${Date.now()}`,
      accountLabel: body.accountLabel ?? "Microsoft Teams (Delegated)",
      accessTokenCiphertext: encryptSecret(body.accessToken),
      scopes: ["ChannelMessage.Send", "Team.ReadBasic.All"],
      status: "active",
    });

    await createAuditLog({
      workspaceId: session.workspaceId,
      actorUserId: session.userId,
      action: "integration.microsoft_connected",
      entityType: "integration",
      entityId: integration.id,
      details: { accountLabel: integration.accountLabel },
    });

    return NextResponse.json({ integration }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireSession();
    const body = createTeamsMappingSchema.parse(await request.json());
    await requireRepositoryAccess(
      session.userId,
      session.workspaceId,
      body.repositoryId
    );

    const integration = body.integrationId
      ? await getIntegrationByIdForWorkspace(body.integrationId, session.workspaceId)
      : await getActiveIntegrationByProvider(session.workspaceId, "microsoft");

    if (!integration || integration.provider !== "microsoft") {
      throw new ConflictError("Connect a Microsoft Teams integration first");
    }

    const mapping = await upsertTeamsChannelMapping({
      workspaceId: session.workspaceId,
      repositoryId: body.repositoryId,
      integrationId: integration.id,
      teamId: body.teamId,
      teamName: body.teamName,
      channelId: body.channelId,
      channelName: body.channelName,
      isEnabled: body.isEnabled ?? true,
    });

    await createAuditLog({
      workspaceId: session.workspaceId,
      actorUserId: session.userId,
      action: "teams.mapping_saved",
      entityType: "teams_channel_mapping",
      entityId: mapping.id,
      details: {
        repositoryId: mapping.repositoryId,
        teamId: mapping.teamId,
        channelId: mapping.channelId,
      },
    });

    return NextResponse.json({ mapping }, { status: 200 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
