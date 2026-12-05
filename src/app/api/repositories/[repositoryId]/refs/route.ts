import { NextResponse } from "next/server";
import { requireRepositoryAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import {
  getActiveIntegrationByProvider,
  getIntegrationByIdForWorkspace,
} from "@/lib/db/queries/workspace-queries";
import { listGitHubBranches, listGitHubTags } from "@/lib/github/branches";
import { listGitLabBranches, listGitLabTags } from "@/lib/gitlab/branches";
import { decryptSecret } from "@/lib/security/encryption";
import { uuidSchema } from "@/lib/security/validation";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ repositoryId: string }> }
) {
  try {
    const session = await requireSession();
    const { repositoryId } = await context.params;
    uuidSchema.parse(repositoryId);

    const repository = await requireRepositoryAccess(
      session.userId,
      session.workspaceId,
      repositoryId
    );

    const provider = (
      repository.provider === "gitlab"
        ? "gitlab"
        : repository.provider === "bitbucket"
          ? "bitbucket"
          : "github"
    ) as "github" | "gitlab" | "bitbucket";

    const linked = await getIntegrationByIdForWorkspace(
      repository.integrationId,
      session.workspaceId
    );
    const active = linked?.accessTokenCiphertext
      ? linked
      : await getActiveIntegrationByProvider(session.workspaceId, provider);

    let token: string | null =
      provider === "gitlab"
        ? process.env.GITLAB_TOKEN?.trim() || null
        : provider === "github"
          ? process.env.GITHUB_TOKEN?.trim() || null
          : null;

    if (active?.accessTokenCiphertext) {
      try {
        token = decryptSecret(active.accessTokenCiphertext);
      } catch {
        // Keep fallback
      }
    }

    if (provider === "bitbucket") {
      return NextResponse.json({
        refs: [],
        hasToken: Boolean(token),
        warning: "Bitbucket branch listing is not implemented yet.",
      });
    }

    try {
      const [branches, tags] =
        provider === "gitlab"
          ? await Promise.all([
              listGitLabBranches(repository.fullPath, token, active?.baseUrl),
              listGitLabTags(repository.fullPath, token, active?.baseUrl),
            ])
          : await Promise.all([
              listGitHubBranches(repository.ownerName, repository.repositoryName, token),
              listGitHubTags(repository.ownerName, repository.repositoryName, token),
            ]);

      return NextResponse.json({
        refs: [...branches, ...tags],
        hasToken: Boolean(token),
      });
    } catch (error) {
      return NextResponse.json({
        refs: [],
        hasToken: Boolean(token),
        warning:
          error instanceof Error
            ? error.message
            : "Could not load branches/tags from provider",
      });
    }
  } catch (error) {
    return toErrorResponse(error);
  }
}
