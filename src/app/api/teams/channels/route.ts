import { NextResponse } from "next/server";
import { requireWorkspaceAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { getActiveIntegrationByProvider } from "@/lib/db/queries/workspace-queries";
import { listJoinedTeams, listTeamChannels } from "@/lib/microsoft-graph/teams";
import { decryptSecret } from "@/lib/security/encryption";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    await requireWorkspaceAccess(session.userId, session.workspaceId);

    const integration = await getActiveIntegrationByProvider(
      session.workspaceId,
      "microsoft"
    );

    if (!integration?.accessTokenCiphertext) {
      return NextResponse.json({
        teams: [],
        channels: [],
        message: "Connect Microsoft Teams in Settings to discover Teams and channels.",
      });
    }

    const token = decryptSecret(integration.accessTokenCiphertext);
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get("teamId");

    if (teamId) {
      const channels = await listTeamChannels(token, teamId);
      return NextResponse.json({ channels });
    }

    const teams = await listJoinedTeams(token);
    return NextResponse.json({ teams });
  } catch (error) {
    return toErrorResponse(error);
  }
}
