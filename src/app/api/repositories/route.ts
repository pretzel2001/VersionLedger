import { NextResponse } from "next/server";
import { requireWorkspaceAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import {
  createRepository,
  listRepositoriesByWorkspace,
  upsertRepositoryCommit,
  upsertRepositoryRef,
} from "@/lib/db/queries/repository-queries";
import {
  createAuditLog,
  getActiveIntegrationByProvider,
  getIntegrationByIdForWorkspace,
  upsertIntegration,
} from "@/lib/db/queries/workspace-queries";
import { fetchGitHubRepository } from "@/lib/github/repositories";
import { fetchGitLabProject } from "@/lib/gitlab/repositories";
import { decryptSecret } from "@/lib/security/encryption";
import { createRepositorySchema } from "@/lib/security/validation";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET() {
  try {
    const session = await requireSession();
    await requireWorkspaceAccess(session.userId, session.workspaceId);
    const items = await listRepositoriesByWorkspace(session.workspaceId);
    return NextResponse.json({ repositories: items });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    await requireWorkspaceAccess(session.userId, session.workspaceId);

    const body = createRepositorySchema.parse(await request.json());
    const provider = body.provider ?? "github";
    const fullPath = body.fullPath ?? `${body.ownerName}/${body.repositoryName}`;

    let integration = body.integrationId
      ? await getIntegrationByIdForWorkspace(body.integrationId, session.workspaceId)
      : await getActiveIntegrationByProvider(session.workspaceId, provider);

    if (!integration) {
      const created = await upsertIntegration({
        workspaceId: session.workspaceId,
        connectedBy: session.userId,
        provider,
        providerAccountId: `public-${provider}`,
        accountLabel: `Public ${provider}`,
        accessTokenCiphertext: null,
        scopes: [],
        status: "active",
      });
      integration = await getIntegrationByIdForWorkspace(
        created.id,
        session.workspaceId
      );
    }

    let token: string | null =
      provider === "gitlab"
        ? process.env.GITLAB_TOKEN?.trim() || null
        : provider === "github"
          ? process.env.GITHUB_TOKEN?.trim() || null
          : null;

    if (integration?.accessTokenCiphertext) {
      try {
        token = decryptSecret(integration.accessTokenCiphertext);
      } catch {
        // Keep env fallback
      }
    }

    let externalRepositoryId = body.externalRepositoryId;
    let defaultBranch = body.defaultBranch ?? "main";
    let description = body.description ?? null;
    let isPrivate = body.isPrivate ?? false;
    let webUrl = body.webUrl ?? null;

    if (!externalRepositoryId) {
      try {
        if (provider === "gitlab") {
          const remote = await fetchGitLabProject(
            fullPath,
            token,
            integration?.baseUrl
          );
          externalRepositoryId = remote.id;
          defaultBranch = body.defaultBranch ?? remote.defaultBranch;
          description = body.description ?? remote.description;
          isPrivate = remote.isPrivate;
          webUrl = body.webUrl ?? remote.webUrl;
        } else if (provider === "github") {
          const remote = await fetchGitHubRepository(
            body.ownerName,
            body.repositoryName,
            token
          );
          externalRepositoryId = String(remote.id);
          defaultBranch = body.defaultBranch ?? remote.defaultBranch;
          description = body.description ?? remote.description;
          isPrivate = remote.isPrivate;
          webUrl = body.webUrl ?? remote.htmlUrl;
        }
      } catch {
        // Deterministic fallback ID for offline/local testing
        externalRepositoryId = String(
          Math.abs(
            Array.from(`${provider}:${fullPath}`).reduce(
              (acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0,
              7
            )
          ) || 1
        );
      }
    }

    const repository = await createRepository({
      workspaceId: session.workspaceId,
      integrationId: integration!.id,
      provider,
      externalRepositoryId: externalRepositoryId!,
      fullPath,
      repositoryName: body.repositoryName,
      ownerName: body.ownerName,
      webUrl,
      description,
      defaultBranch,
      isPrivate,
    });

    if (body.initialSha) {
      const commit = await upsertRepositoryCommit({
        repositoryId: repository.id,
        sha: body.initialSha,
        commitMessage: body.initialCommitMessage ?? "Registered initial commit",
      });
      await upsertRepositoryRef({
        repositoryId: repository.id,
        refName: defaultBranch,
        refType: "branch",
        latestCommitId: commit.id,
      });
    }

    await createAuditLog({
      workspaceId: session.workspaceId,
      actorUserId: session.userId,
      action: "repository.connected",
      entityType: "repository",
      entityId: repository.id,
      details: {
        provider: repository.provider,
        fullPath: repository.fullPath,
      },
    });

    return NextResponse.json({ repository }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
