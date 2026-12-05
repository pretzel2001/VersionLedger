import "server-only";

import { getAnalysisRunById } from "../db/queries/analysis-queries";
import { getSnapshotById } from "../db/queries/documentation-queries";
import { getRepositoryById } from "../db/queries/repository-queries";
import { getWorkspaceMembership } from "../db/queries/workspace-queries";
import { ForbiddenError, NotFoundError } from "../shared/errors";

export async function requireWorkspaceAccess(userId: string, workspaceId: string) {
  const membership = await getWorkspaceMembership(workspaceId, userId);
  if (!membership) {
    throw new ForbiddenError("You do not belong to this workspace");
  }
  return membership;
}

export async function requireRepositoryAccess(
  userId: string,
  workspaceId: string,
  repositoryId: string
) {
  await requireWorkspaceAccess(userId, workspaceId);
  const repo = await getRepositoryById(repositoryId);
  if (!repo) {
    throw new NotFoundError("Repository not found");
  }
  if (repo.workspaceId !== workspaceId) {
    throw new ForbiddenError("Repository belongs to another workspace");
  }
  return repo;
}

export async function requireAnalysisRunAccess(
  userId: string,
  workspaceId: string,
  analysisRunId: string
) {
  const run = await getAnalysisRunById(analysisRunId);
  if (!run) {
    throw new NotFoundError("Analysis run not found");
  }
  const repo = await requireRepositoryAccess(userId, workspaceId, run.repositoryId);
  return { run, repository: repo };
}

export async function requireSnapshotAccess(
  userId: string,
  workspaceId: string,
  snapshotId: string
) {
  const detail = await getSnapshotById(snapshotId);
  if (!detail) {
    throw new NotFoundError("Documentation snapshot not found");
  }
  await requireWorkspaceAccess(userId, workspaceId);
  if (detail.repository.workspaceId !== workspaceId) {
    throw new ForbiddenError("Snapshot belongs to another workspace");
  }
  return detail;
}
