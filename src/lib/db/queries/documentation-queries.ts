import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { db } from "../index";
import {
  analysisRuns,
  claimEvidence,
  documentationClaims,
  documentationDrafts,
  documentationSnapshots,
  evidenceItems,
  repositories,
  repositoryCommits,
  verificationChecks,
} from "../schema";

export async function listSnapshotsForWorkspace(workspaceId: string, limit = 50) {
  return db
    .select({
      id: documentationSnapshots.id,
      repositoryId: documentationSnapshots.repositoryId,
      repositoryName: repositories.repositoryName,
      ownerName: repositories.ownerName,
      analysisRunId: documentationSnapshots.analysisRunId,
      draftId: documentationSnapshots.draftId,
      commitId: documentationSnapshots.commitId,
      commitSha: repositoryCommits.sha,
      previousSnapshotId: documentationSnapshots.previousSnapshotId,
      snapshotNumber: documentationSnapshots.snapshotNumber,
      versionLabel: documentationSnapshots.versionLabel,
      refName: documentationSnapshots.refName,
      contentHash: documentationSnapshots.contentHash,
      verificationSummary: documentationSnapshots.verificationSummary,
      publishedBy: documentationSnapshots.publishedBy,
      publishedAt: documentationSnapshots.publishedAt,
    })
    .from(documentationSnapshots)
    .innerJoin(repositories, eq(documentationSnapshots.repositoryId, repositories.id))
    .innerJoin(
      repositoryCommits,
      eq(documentationSnapshots.commitId, repositoryCommits.id)
    )
    .where(eq(repositories.workspaceId, workspaceId))
    .orderBy(desc(documentationSnapshots.publishedAt))
    .limit(limit);
}

export async function listSnapshotsByRepository(repositoryId: string) {
  return db
    .select({
      id: documentationSnapshots.id,
      repositoryId: documentationSnapshots.repositoryId,
      analysisRunId: documentationSnapshots.analysisRunId,
      commitId: documentationSnapshots.commitId,
      commitSha: repositoryCommits.sha,
      previousSnapshotId: documentationSnapshots.previousSnapshotId,
      snapshotNumber: documentationSnapshots.snapshotNumber,
      versionLabel: documentationSnapshots.versionLabel,
      refName: documentationSnapshots.refName,
      contentHash: documentationSnapshots.contentHash,
      verificationSummary: documentationSnapshots.verificationSummary,
      publishedAt: documentationSnapshots.publishedAt,
    })
    .from(documentationSnapshots)
    .innerJoin(
      repositoryCommits,
      eq(documentationSnapshots.commitId, repositoryCommits.id)
    )
    .where(eq(documentationSnapshots.repositoryId, repositoryId))
    .orderBy(desc(documentationSnapshots.snapshotNumber));
}

export async function getSnapshotById(snapshotId: string) {
  const [row] = await db
    .select({
      snapshot: documentationSnapshots,
      repository: repositories,
      commit: repositoryCommits,
      draft: documentationDrafts,
    })
    .from(documentationSnapshots)
    .innerJoin(repositories, eq(documentationSnapshots.repositoryId, repositories.id))
    .innerJoin(
      repositoryCommits,
      eq(documentationSnapshots.commitId, repositoryCommits.id)
    )
    .innerJoin(
      documentationDrafts,
      eq(documentationSnapshots.draftId, documentationDrafts.id)
    )
    .where(eq(documentationSnapshots.id, snapshotId))
    .limit(1);

  if (!row) return null;

  const [claims, checks, evidence] = await Promise.all([
    db
      .select()
      .from(documentationClaims)
      .where(eq(documentationClaims.snapshotId, snapshotId))
      .orderBy(documentationClaims.createdAt),
    db
      .select()
      .from(verificationChecks)
      .where(eq(verificationChecks.analysisRunId, row.snapshot.analysisRunId))
      .orderBy(verificationChecks.executedAt),
    db
      .select()
      .from(evidenceItems)
      .where(eq(evidenceItems.analysisRunId, row.snapshot.analysisRunId))
      .orderBy(evidenceItems.createdAt),
  ]);

  return {
    ...row,
    claims,
    checks,
    evidence,
  };
}

export async function publishDraftAsSnapshot(input: {
  analysisRunId: string;
  draftId: string;
  publishedBy: string;
  versionLabel?: string | null;
  refName?: string | null;
  verificationSummary: Record<string, unknown>;
  claims?: Array<{
    sectionName: string | null;
    claimText: string;
    claimType: "observed" | "inferred" | "unknown";
    confidence: "high" | "medium" | "low";
    evidenceIds?: string[];
  }>;
}) {
  return db.transaction(async (tx) => {
    const [run] = await tx
      .select()
      .from(analysisRuns)
      .where(eq(analysisRuns.id, input.analysisRunId))
      .limit(1);

    if (!run) {
      throw new Error("Analysis run not found");
    }

    const [draft] = await tx
      .select()
      .from(documentationDrafts)
      .where(
        and(
          eq(documentationDrafts.id, input.draftId),
          eq(documentationDrafts.analysisRunId, input.analysisRunId)
        )
      )
      .limit(1);

    if (!draft) {
      throw new Error("Documentation draft not found");
    }

    const [existingForCommitHash] = await tx
      .select()
      .from(documentationSnapshots)
      .where(
        and(
          eq(documentationSnapshots.repositoryId, run.repositoryId),
          eq(documentationSnapshots.commitId, run.targetCommitId),
          eq(documentationSnapshots.contentHash, draft.contentHash)
        )
      )
      .limit(1);

    if (existingForCommitHash) {
      return existingForCommitHash;
    }

    const [latestSnapshot] = await tx
      .select()
      .from(documentationSnapshots)
      .where(eq(documentationSnapshots.repositoryId, run.repositoryId))
      .orderBy(desc(documentationSnapshots.snapshotNumber))
      .limit(1);

    const nextSnapshotNumber = (latestSnapshot?.snapshotNumber ?? 0) + 1;

    await tx
      .update(documentationDrafts)
      .set({ status: "approved" })
      .where(eq(documentationDrafts.id, draft.id));

    const [snapshot] = await tx
      .insert(documentationSnapshots)
      .values({
        repositoryId: run.repositoryId,
        analysisRunId: run.id,
        draftId: draft.id,
        commitId: run.targetCommitId,
        previousSnapshotId: latestSnapshot?.id ?? null,
        snapshotNumber: nextSnapshotNumber,
        versionLabel: input.versionLabel ?? `v${nextSnapshotNumber}`,
        refName: input.refName ?? null,
        contentMarkdown: draft.contentMarkdown,
        contentHash: draft.contentHash,
        verificationSummary: input.verificationSummary,
        publishedBy: input.publishedBy,
      })
      .returning();

    if (input.claims && input.claims.length > 0) {
      for (const claim of input.claims) {
        const [insertedClaim] = await tx
          .insert(documentationClaims)
          .values({
            analysisRunId: run.id,
            snapshotId: snapshot.id,
            sectionName: claim.sectionName,
            claimText: claim.claimText,
            claimType: claim.claimType,
            confidence: claim.confidence,
          })
          .returning();

        for (const evidenceId of claim.evidenceIds ?? []) {
          await tx
            .insert(claimEvidence)
            .values({
              analysisRunId: run.id,
              claimId: insertedClaim.id,
              evidenceId,
            })
            .onConflictDoNothing();
        }
      }
    }

    await tx
      .update(verificationChecks)
      .set({ snapshotId: snapshot.id })
      .where(eq(verificationChecks.analysisRunId, run.id));

    await tx
      .update(analysisRuns)
      .set({
        status: "completed",
        currentStep: "published",
        completedAt: new Date(),
      })
      .where(eq(analysisRuns.id, run.id));

    return snapshot;
  });
}
