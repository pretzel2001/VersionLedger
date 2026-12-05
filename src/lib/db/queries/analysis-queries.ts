import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { db } from "../index";
import {
  analysisFacts,
  analysisRuns,
  analysisSteps,
  changeImpacts,
  documentationDrafts,
  evidenceItems,
  factEvidence,
  repositories,
  repositoryCommits,
  verificationChecks,
} from "../schema";

export async function listAnalysisRunsForWorkspace(workspaceId: string, limit = 50) {
  return db
    .select({
      id: analysisRuns.id,
      repositoryId: analysisRuns.repositoryId,
      repositoryName: repositories.repositoryName,
      ownerName: repositories.ownerName,
      targetCommitId: analysisRuns.targetCommitId,
      baseCommitId: analysisRuns.baseCommitId,
      targetSha: repositoryCommits.sha,
      status: analysisRuns.status,
      currentStep: analysisRuns.currentStep,
      errorSummary: analysisRuns.errorSummary,
      startedAt: analysisRuns.startedAt,
      completedAt: analysisRuns.completedAt,
      createdAt: analysisRuns.createdAt,
    })
    .from(analysisRuns)
    .innerJoin(repositories, eq(analysisRuns.repositoryId, repositories.id))
    .innerJoin(
      repositoryCommits,
      eq(analysisRuns.targetCommitId, repositoryCommits.id)
    )
    .where(eq(repositories.workspaceId, workspaceId))
    .orderBy(desc(analysisRuns.createdAt))
    .limit(limit);
}

export async function listAnalysisRunsByRepository(repositoryId: string, limit = 30) {
  return db
    .select({
      id: analysisRuns.id,
      repositoryId: analysisRuns.repositoryId,
      targetCommitId: analysisRuns.targetCommitId,
      baseCommitId: analysisRuns.baseCommitId,
      targetSha: repositoryCommits.sha,
      status: analysisRuns.status,
      currentStep: analysisRuns.currentStep,
      errorSummary: analysisRuns.errorSummary,
      startedAt: analysisRuns.startedAt,
      completedAt: analysisRuns.completedAt,
      createdAt: analysisRuns.createdAt,
    })
    .from(analysisRuns)
    .innerJoin(
      repositoryCommits,
      eq(analysisRuns.targetCommitId, repositoryCommits.id)
    )
    .where(eq(analysisRuns.repositoryId, repositoryId))
    .orderBy(desc(analysisRuns.createdAt))
    .limit(limit);
}

export async function getAnalysisRunById(analysisRunId: string) {
  const [run] = await db
    .select()
    .from(analysisRuns)
    .where(eq(analysisRuns.id, analysisRunId))
    .limit(1);

  return run ?? null;
}

export async function getAnalysisRunByIdempotencyKey(
  repositoryId: string,
  idempotencyKey: string
) {
  const [run] = await db
    .select()
    .from(analysisRuns)
    .where(
      and(
        eq(analysisRuns.repositoryId, repositoryId),
        eq(analysisRuns.idempotencyKey, idempotencyKey)
      )
    )
    .limit(1);

  return run ?? null;
}

export async function createAnalysisRun(input: {
  repositoryId: string;
  targetCommitId: string;
  baseCommitId?: string | null;
  createdBy: string | null;
  idempotencyKey?: string | null;
}) {
  const [run] = await db
    .insert(analysisRuns)
    .values({
      repositoryId: input.repositoryId,
      targetCommitId: input.targetCommitId,
      baseCommitId: input.baseCommitId ?? null,
      createdBy: input.createdBy,
      status: "queued",
      currentStep: "resolving_revision",
      idempotencyKey: input.idempotencyKey ?? null,
      startedAt: new Date(),
    })
    .returning();

  return run;
}

export async function updateAnalysisRunStatus(
  analysisRunId: string,
  patch: {
    status?:
      | "queued"
      | "running"
      | "awaiting_review"
      | "completed"
      | "partial"
      | "failed"
      | "cancelled";
    currentStep?: string | null;
    errorSummary?: string | null;
    completedAt?: Date | null;
  }
) {
  const [updated] = await db
    .update(analysisRuns)
    .set(patch)
    .where(eq(analysisRuns.id, analysisRunId))
    .returning();

  return updated ?? null;
}

export async function upsertAnalysisStep(input: {
  analysisRunId: string;
  stepKey: string;
  status: "pending" | "running" | "completed" | "failed" | "skipped";
  inputSummary?: Record<string, unknown>;
  outputSummary?: Record<string, unknown>;
  errorMessage?: string | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
}) {
  const [step] = await db
    .insert(analysisSteps)
    .values({
      analysisRunId: input.analysisRunId,
      stepKey: input.stepKey,
      status: input.status,
      inputSummary: input.inputSummary ?? {},
      outputSummary: input.outputSummary ?? {},
      errorMessage: input.errorMessage ?? null,
      startedAt: input.startedAt ?? new Date(),
      completedAt: input.completedAt ?? null,
    })
    .onConflictDoUpdate({
      target: [analysisSteps.analysisRunId, analysisSteps.stepKey],
      set: {
        status: input.status,
        inputSummary: input.inputSummary ?? undefined,
        outputSummary: input.outputSummary ?? undefined,
        errorMessage: input.errorMessage ?? null,
        completedAt: input.completedAt ?? null,
      },
    })
    .returning();

  return step;
}

export async function insertAnalysisArtifacts(input: {
  analysisRunId: string;
  repositoryId: string;
  commitId: string;
  evidence: Array<{
    key: string;
    evidenceType: string;
    repositoryPath: string | null;
    lineStart: number | null;
    lineEnd: number | null;
    contentHash: string | null;
    description: string;
    metadata?: Record<string, unknown>;
  }>;
  facts: Array<{
    category: string;
    subject: string | null;
    statement: string;
    confidence: "high" | "medium" | "low";
    isInference: boolean;
    evidenceKeys: string[];
    metadata?: Record<string, unknown>;
  }>;
  impacts: Array<{
    filePath: string;
    oldFilePath?: string | null;
    changeType: "added" | "modified" | "deleted" | "renamed";
    impactType:
      | "api"
      | "database"
      | "dependency"
      | "configuration"
      | "test"
      | "documentation"
      | "other";
    affectedSection: string | null;
    rationale: string;
    confidence: "high" | "medium" | "low";
    evidenceKey?: string | null;
  }>;
  draft: {
    contentMarkdown: string;
    contentHash: string;
    generatorVersion: string;
  };
}) {
  return db.transaction(async (tx) => {
    const keyToEvidenceId = new Map<string, string>();

    for (const item of input.evidence) {
      const [inserted] = await tx
        .insert(evidenceItems)
        .values({
          analysisRunId: input.analysisRunId,
          repositoryId: input.repositoryId,
          commitId: input.commitId,
          evidenceType: item.evidenceType,
          repositoryPath: item.repositoryPath,
          lineStart: item.lineStart,
          lineEnd: item.lineEnd,
          contentHash: item.contentHash,
          description: item.description,
          metadata: item.metadata ?? {},
        })
        .returning();

      keyToEvidenceId.set(item.key, inserted.id);
    }

    for (const fact of input.facts) {
      const [insertedFact] = await tx
        .insert(analysisFacts)
        .values({
          analysisRunId: input.analysisRunId,
          category: fact.category,
          subject: fact.subject,
          statement: fact.statement,
          confidence: fact.confidence,
          isInference: fact.isInference,
          metadata: fact.metadata ?? {},
        })
        .returning();

      for (const evidenceKey of fact.evidenceKeys) {
        const evidenceId = keyToEvidenceId.get(evidenceKey);
        if (evidenceId) {
          await tx
            .insert(factEvidence)
            .values({
              analysisRunId: input.analysisRunId,
              factId: insertedFact.id,
              evidenceId,
            })
            .onConflictDoNothing();
        }
      }
    }

    for (const impact of input.impacts) {
      await tx.insert(changeImpacts).values({
        analysisRunId: input.analysisRunId,
        repositoryId: input.repositoryId,
        filePath: impact.filePath,
        oldFilePath: impact.oldFilePath ?? null,
        changeType: impact.changeType,
        impactType: impact.impactType,
        affectedSection: impact.affectedSection,
        rationale: impact.rationale,
        confidence: impact.confidence,
        evidenceId: impact.evidenceKey
          ? (keyToEvidenceId.get(impact.evidenceKey) ?? null)
          : null,
      });
    }

    const existingDrafts = await tx
      .select({ draftNumber: documentationDrafts.draftNumber })
      .from(documentationDrafts)
      .where(eq(documentationDrafts.analysisRunId, input.analysisRunId))
      .orderBy(desc(documentationDrafts.draftNumber))
      .limit(1);

    const nextDraftNumber = (existingDrafts[0]?.draftNumber ?? 0) + 1;

    const [draft] = await tx
      .insert(documentationDrafts)
      .values({
        analysisRunId: input.analysisRunId,
        draftNumber: nextDraftNumber,
        contentMarkdown: input.draft.contentMarkdown,
        contentHash: input.draft.contentHash,
        generatorVersion: input.draft.generatorVersion,
        status: "draft",
      })
      .returning();

    return { draft, evidenceCount: keyToEvidenceId.size };
  });
}

export async function insertAdditionalDocumentationDraft(input: {
  analysisRunId: string;
  contentMarkdown: string;
  contentHash: string;
  generatorVersion: string;
}) {
  return db.transaction(async (tx) => {
    const existingDrafts = await tx
      .select({ draftNumber: documentationDrafts.draftNumber })
      .from(documentationDrafts)
      .where(eq(documentationDrafts.analysisRunId, input.analysisRunId))
      .orderBy(desc(documentationDrafts.draftNumber))
      .limit(1);

    const nextDraftNumber = (existingDrafts[0]?.draftNumber ?? 0) + 1;

    const [draft] = await tx
      .insert(documentationDrafts)
      .values({
        analysisRunId: input.analysisRunId,
        draftNumber: nextDraftNumber,
        contentMarkdown: input.contentMarkdown,
        contentHash: input.contentHash,
        generatorVersion: input.generatorVersion,
        status: "draft",
      })
      .returning();

    return draft;
  });
}

export async function getAnalysisRunDetail(analysisRunId: string) {
  const run = await getAnalysisRunById(analysisRunId);
  if (!run) return null;

  const [repository] = await db
    .select()
    .from(repositories)
    .where(eq(repositories.id, run.repositoryId))
    .limit(1);

  const [targetCommit] = await db
    .select()
    .from(repositoryCommits)
    .where(eq(repositoryCommits.id, run.targetCommitId))
    .limit(1);

  const baseCommit = run.baseCommitId
    ? (
        await db
          .select()
          .from(repositoryCommits)
          .where(eq(repositoryCommits.id, run.baseCommitId))
          .limit(1)
      )[0] ?? null
    : null;

  const [steps, facts, evidence, impacts, drafts, checks] = await Promise.all([
    db
      .select()
      .from(analysisSteps)
      .where(eq(analysisSteps.analysisRunId, analysisRunId))
      .orderBy(analysisSteps.createdAt),
    db
      .select()
      .from(analysisFacts)
      .where(eq(analysisFacts.analysisRunId, analysisRunId))
      .orderBy(analysisFacts.createdAt),
    db
      .select()
      .from(evidenceItems)
      .where(eq(evidenceItems.analysisRunId, analysisRunId))
      .orderBy(evidenceItems.createdAt),
    db
      .select()
      .from(changeImpacts)
      .where(eq(changeImpacts.analysisRunId, analysisRunId))
      .orderBy(changeImpacts.createdAt),
    db
      .select()
      .from(documentationDrafts)
      .where(eq(documentationDrafts.analysisRunId, analysisRunId))
      .orderBy(desc(documentationDrafts.draftNumber)),
    db
      .select()
      .from(verificationChecks)
      .where(eq(verificationChecks.analysisRunId, analysisRunId))
      .orderBy(verificationChecks.executedAt),
  ]);

  return {
    run,
    repository: repository ?? null,
    targetCommit: targetCommit ?? null,
    baseCommit,
    steps,
    facts,
    evidence,
    impacts,
    drafts,
    checks,
  };
}
