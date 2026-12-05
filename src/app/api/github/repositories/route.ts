import { NextResponse } from "next/server";
import { requireWorkspaceAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { getActiveIntegrationByProvider } from "@/lib/db/queries/workspace-queries";
import { listAccessibleGitHubRepositories } from "@/lib/github/repositories";
import { decryptSecret } from "@/lib/security/encryption";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET() {
  try {
    const session = await requireSession();
    await requireWorkspaceAccess(session.userId, session.workspaceId);

    const integration = await getActiveIntegrationByProvider(
      session.workspaceId,
      "github"
    );

    let token = process.env.GITHUB_TOKEN?.trim() ?? null;
    if (!token && integration?.accessTokenCiphertext) {
      token = decryptSecret(integration.accessTokenCiphertext);
    }

    if (!token) {
      return NextResponse.json({
        repositories: [],
        hasToken: false,
        message:
          "No GitHub token connected yet. Connect GitHub OAuth or save a Personal Access Token in Settings -> Integrations to load public and private repositories.",
      });
    }

    const repositories = await listAccessibleGitHubRepositories(token);
    return NextResponse.json({ repositories, hasToken: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
