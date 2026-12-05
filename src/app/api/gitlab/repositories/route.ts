import { NextResponse } from "next/server";
import { requireWorkspaceAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { getActiveIntegrationByProvider } from "@/lib/db/queries/workspace-queries";
import { listAccessibleGitLabProjects } from "@/lib/gitlab/repositories";
import { decryptSecret } from "@/lib/security/encryption";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET() {
  try {
    const session = await requireSession();
    await requireWorkspaceAccess(session.userId, session.workspaceId);

    const integration = await getActiveIntegrationByProvider(
      session.workspaceId,
      "gitlab"
    );

    let token = process.env.GITLAB_TOKEN?.trim() ?? null;
    if (!token && integration?.accessTokenCiphertext) {
      token = decryptSecret(integration.accessTokenCiphertext);
    }

    if (!token) {
      return NextResponse.json({
        repositories: [],
        hasToken: false,
        message:
          "No GitLab token connected yet. Connect GitLab OAuth or save a GitLab Personal Access Token in Settings -> Integrations.",
      });
    }

    const repositories = await listAccessibleGitLabProjects(
      token,
      integration?.baseUrl
    );
    return NextResponse.json({ repositories, hasToken: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
