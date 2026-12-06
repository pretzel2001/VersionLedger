import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { db } from "../index";
import { repositories, repositoryCommits, repositoryRefs } from "../schema";

export async function listRepositoriesByWorkspace(workspaceId: string) {
  return db
    .select()
    .from(repositories)
    .where(
      and(
        eq(repositories.workspaceId, workspaceId),
        eq(repositories.isActive, true)
      )
    )
    .orderBy(desc(repositories.updatedAt));
}

export async function getRepositoryByIdForWorkspace(
  repositoryId: string,
  workspaceId: string
) {
  const [repo] = await db
    .select()
    .from(repositories)
    .where(
      and(
        eq(repositories.id, repositoryId),
        eq(repositories.workspaceId, workspaceId)
      )
    )
    .limit(1);

  return repo ?? null;
}

export async function getRepositoryById(repositoryId: string) {
  const [repo] = await db
    .select()
    .from(repositories)
    .where(eq(repositories.id, repositoryId))
    .limit(1);

  return repo ?? null;
}

export async function createRepository(input: {
  workspaceId: string;
  integrationId: string;
  provider?: "github" | "gitlab" | "bitbucket";
  externalRepositoryId: string;
  fullPath: string;
  repositoryName: string;
  ownerName: string;
  webUrl?: string | null;
  description?: string | null;
  defaultBranch?: string | null;
  isPrivate?: boolean;
}) {
  const provider = input.provider ?? "github";
  const [repo] = await db
    .insert(repositories)
    .values({
      workspaceId: input.workspaceId,
      integrationId: input.integrationId,
      provider,
      externalRepositoryId: input.externalRepositoryId,
      fullPath: input.fullPath,
      repositoryName: input.repositoryName,
      ownerName: input.ownerName,
      webUrl: input.webUrl ?? null,
      description: input.description ?? null,
      defaultBranch: input.defaultBranch ?? "main",
      isPrivate: input.isPrivate ?? false,
      isActive: true,
    })
    .onConflictDoUpdate({
      target: [
        repositories.workspaceId,
        repositories.provider,
        repositories.externalRepositoryId,
      ],
      set: {
        integrationId: input.integrationId,
        fullPath: input.fullPath,
        repositoryName: input.repositoryName,
        ownerName: input.ownerName,
        webUrl: input.webUrl ?? undefined,
        description: input.description ?? null,
        defaultBranch: input.defaultBranch ?? "main",
        isPrivate: input.isPrivate ?? false,
        isActive: true,
      },
    })
    .returning();

  return repo;
}

export async function updateRepository(
  repositoryId: string,
  workspaceId: string,
  patch: {
    defaultBranch?: string | null;
    description?: string | null;
    isActive?: boolean;
  }
) {
  const [updated] = await db
    .update(repositories)
    .set(patch)
    .where(
      and(
        eq(repositories.id, repositoryId),
        eq(repositories.workspaceId, workspaceId)
      )
    )
    .returning();

  return updated ?? null;
}

export async function upsertRepositoryCommit(input: {
  repositoryId: string;
  sha: string;
  commitMessage?: string | null;
  authorName?: string | null;
  authorEmail?: string | null;
  committedAt?: Date | null;
}) {
  const [commit] = await db
    .insert(repositoryCommits)
    .values({
      repositoryId: input.repositoryId,
      sha: input.sha,
      commitMessage: input.commitMessage ?? null,
      authorName: input.authorName ?? null,
      authorEmail: input.authorEmail ?? null,
      committedAt: input.committedAt ?? null,
    })
    .onConflictDoUpdate({
      target: [repositoryCommits.repositoryId, repositoryCommits.sha],
      set: {
        commitMessage: input.commitMessage ?? undefined,
        authorName: input.authorName ?? undefined,
        authorEmail: input.authorEmail ?? undefined,
        committedAt: input.committedAt ?? undefined,
        fetchedAt: new Date(),
      },
    })
    .returning();

  return commit;
}

export async function getCommitById(commitId: string, repositoryId: string) {
  const [commit] = await db
    .select()
    .from(repositoryCommits)
    .where(
      and(
        eq(repositoryCommits.id, commitId),
        eq(repositoryCommits.repositoryId, repositoryId)
      )
    )
    .limit(1);

  return commit ?? null;
}

export async function getCommitBySha(repositoryId: string, sha: string) {
  const [commit] = await db
    .select()
    .from(repositoryCommits)
    .where(
      and(
        eq(repositoryCommits.repositoryId, repositoryId),
        eq(repositoryCommits.sha, sha)
      )
    )
    .limit(1);

  return commit ?? null;
}

export async function listCommitsByRepository(repositoryId: string, limit = 30) {
  return db
    .select()
    .from(repositoryCommits)
    .where(eq(repositoryCommits.repositoryId, repositoryId))
    .orderBy(desc(repositoryCommits.committedAt), desc(repositoryCommits.fetchedAt))
    .limit(limit);
}

export async function upsertRepositoryRef(input: {
  repositoryId: string;
  refName: string;
  refType: "branch" | "tag";
  latestCommitId?: string | null;
}) {
  const [ref] = await db
    .insert(repositoryRefs)
    .values({
      repositoryId: input.repositoryId,
      refName: input.refName,
      refType: input.refType,
      latestCommitId: input.latestCommitId ?? null,
    })
    .onConflictDoUpdate({
      target: [
        repositoryRefs.repositoryId,
        repositoryRefs.refType,
        repositoryRefs.refName,
      ],
      set: {
        latestCommitId: input.latestCommitId ?? null,
      },
    })
    .returning();

  return ref;
}

export async function listRefsByRepository(repositoryId: string) {
  return db
    .select()
    .from(repositoryRefs)
    .where(eq(repositoryRefs.repositoryId, repositoryId))
    .orderBy(repositoryRefs.refType, repositoryRefs.refName);
}
