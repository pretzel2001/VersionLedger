import "server-only";

import {
  createAnalysisRun,
  getAnalysisRunByIdempotencyKey,
  getAnalysisRunDetail,
  insertAdditionalDocumentationDraft,
  insertAnalysisArtifacts,
  updateAnalysisRunStatus,
  upsertAnalysisStep,
} from "../db/queries/analysis-queries";
import {
  getCommitBySha,
  upsertRepositoryCommit,
  upsertRepositoryRef,
} from "../db/queries/repository-queries";
import { replaceVerificationChecksForRun } from "../db/queries/verification-queries";
import {
  createAuditLog,
  getActiveIntegrationByProvider,
  getIntegrationByIdForWorkspace,
} from "../db/queries/workspace-queries";
import {
  fetchBoundedRepositoryFiles,
  resolveGitHubCommit,
} from "../github/commits";
import { compareGitHubCommits } from "../github/comparisons";
import {
  fetchBoundedGitLabFiles,
  resolveGitLabCommit,
} from "../gitlab/commits";
import { compareGitLabCommits } from "../gitlab/comparisons";
import { decryptSecret } from "../security/encryption";
import { isSafeRepositoryPath } from "../security/validation";
import { AppError, ValidationError } from "../shared/errors";
import type { RepositoryFileArtifact } from "../shared/types";
import { skillRegistry } from "./registry";
import { runAiDocumentationGenerationSkill } from "./skills/documentation-generation";

export async function runAnalysisWorkflow(input: {
  workspaceId: string;
  userId: string;
  repository: {
    id: string;
    integrationId: string;
    provider: string;
    externalRepositoryId: string;
    fullPath: string;
    ownerName: string;
    repositoryName: string;
    defaultBranch: string | null;
  };
  refName?: string;
  refType?: "branch" | "tag" | "commit";
  targetSha?: string;
  baseSha?: string;
  generationMode?: "deterministic" | "ai";
  idempotencyKey?: string;
  localFiles?: Array<{ path: string; content: string }>;
}) {
  if (input.idempotencyKey) {
    const existing = await getAnalysisRunByIdempotencyKey(
      input.repository.id,
      input.idempotencyKey
    );
    if (existing) {
      return getAnalysisRunDetail(existing.id);
    }
  }

  const provider = (
    input.repository.provider === "gitlab"
      ? "gitlab"
      : input.repository.provider === "bitbucket"
        ? "bitbucket"
        : "github"
  ) as "github" | "gitlab" | "bitbucket";

  const linkedIntegration = await getIntegrationByIdForWorkspace(
    input.repository.integrationId,
    input.workspaceId
  );
  const activeIntegration = linkedIntegration?.accessTokenCiphertext
    ? linkedIntegration
    : await getActiveIntegrationByProvider(input.workspaceId, provider);

  let providerToken: string | null =
    provider === "gitlab"
      ? process.env.GITLAB_TOKEN?.trim() || null
      : provider === "github"
        ? process.env.GITHUB_TOKEN?.trim() || null
        : null;

  if (activeIntegration?.accessTokenCiphertext) {
    try {
      providerToken = decryptSecret(activeIntegration.accessTokenCiphertext);
    } catch {
      // Keep env fallback
    }
  }
  const baseUrl = activeIntegration?.baseUrl ?? null;

  const refToResolve =
    input.targetSha ?? input.refName ?? input.repository.defaultBranch ?? "main";

  let resolvedSha = input.targetSha ?? null;
  let commitMessage: string | null = null;
  let authorName: string | null = null;
  let authorEmail: string | null = null;
  let committedAt: Date | null = null;

  if (!input.localFiles || input.localFiles.length === 0) {
    if (provider === "bitbucket") {
      throw new AppError(
        "Bitbucket repository fetching is not implemented yet; supply localFiles or use GitHub/GitLab.",
        501,
        "BITBUCKET_NOT_IMPLEMENTED"
      );
    }

    try {
      const resolved =
        provider === "gitlab"
          ? await resolveGitLabCommit(
              input.repository.fullPath,
              refToResolve,
              providerToken,
              baseUrl
            )
          : await resolveGitHubCommit(
              input.repository.ownerName,
              input.repository.repositoryName,
              refToResolve,
              providerToken
            );

      resolvedSha = resolved.sha;
      commitMessage = resolved.message;
      authorName = resolved.authorName;
      authorEmail = resolved.authorEmail;
      committedAt = resolved.committedAt;
    } catch (error) {
      if (!resolvedSha) {
        const providerName = provider === "gitlab" ? "GitLab" : "GitHub";
        const tokenHint = providerToken
          ? `Check that the branch or tag exists on ${providerName} and your token has access.`
          : `No ${providerName} token is connected. If this repository is private, connect ${providerName} in Settings -> Integrations first.`;
        throw new AppError(
          `Could not resolve "${refToResolve}" on ${input.repository.fullPath}. ${tokenHint} (${error instanceof Error ? error.message : "unknown"})`,
          502,
          "REVISION_RESOLUTION_FAILED"
        );
      }
    }
  }

  if (!resolvedSha) {
    throw new ValidationError(
      "A targetSha (40/64 hex chars) or resolvable branch/tag refName is required"
    );
  }

  const targetCommit = await upsertRepositoryCommit({
    repositoryId: input.repository.id,
    sha: resolvedSha,
    commitMessage,
    authorName,
    authorEmail,
    committedAt,
  });

  if (input.refName && input.refType !== "commit") {
    await upsertRepositoryRef({
      repositoryId: input.repository.id,
      refName: input.refName,
      refType: input.refType === "tag" ? "tag" : "branch",
      latestCommitId: targetCommit.id,
    });
  }

  const baseCommit = input.baseSha
    ? (await getCommitBySha(input.repository.id, input.baseSha)) ??
      (await upsertRepositoryCommit({
        repositoryId: input.repository.id,
        sha: input.baseSha,
      }))
    : null;

  const run = await createAnalysisRun({
    repositoryId: input.repository.id,
    targetCommitId: targetCommit.id,
    baseCommitId: baseCommit?.id ?? null,
    createdBy: input.userId,
    idempotencyKey: input.idempotencyKey,
  });

  await upsertAnalysisStep({
    analysisRunId: run.id,
    stepKey: "resolving_revision",
    status: "completed",
    outputSummary: { commitSha: targetCommit.sha, provider },
    completedAt: new Date(),
  });

  try {
    await updateAnalysisRunStatus(run.id, {
      status: "running",
      currentStep: "fetching",
    });
    await upsertAnalysisStep({
      analysisRunId: run.id,
      stepKey: "fetching",
      status: "running",
    });

    let files: RepositoryFileArtifact[] = [];
    let skipped: Array<{ path: string; reason: string }> = [];

    if (input.localFiles && input.localFiles.length > 0) {
      for (const f of input.localFiles) {
        if (!isSafeRepositoryPath(f.path)) {
          skipped.push({ path: f.path, reason: "Excluded secret or unsafe path" });
        } else {
          files.push({ path: f.path, sha: targetCommit.sha, content: f.content });
        }
      }
    } else if (provider === "gitlab") {
      const fetched = await fetchBoundedGitLabFiles(
        input.repository.fullPath,
        targetCommit.sha,
        providerToken,
        baseUrl
      );
      files = fetched.files;
      skipped = fetched.skipped;
    } else {
      const fetched = await fetchBoundedRepositoryFiles(
        input.repository.ownerName,
        input.repository.repositoryName,
        targetCommit.sha,
        providerToken
      );
      files = fetched.files;
      skipped = fetched.skipped;
    }

    await upsertAnalysisStep({
      analysisRunId: run.id,
      stepKey: "fetching",
      status: "completed",
      outputSummary: { fileCount: files.length, skippedCount: skipped.length },
      completedAt: new Date(),
    });

    await updateAnalysisRunStatus(run.id, { currentStep: "analysing" });
    const analysisRes = skillRegistry.repositoryAnalysis({ files, skipped });
    const analysisData = analysisRes.data!;

    await upsertAnalysisStep({
      analysisRunId: run.id,
      stepKey: "analysing",
      status: "completed",
      outputSummary: {
        supportedFilesCount: analysisData.supportedFilesCount,
        factsCount: analysisData.facts.length,
        evidenceCount: analysisData.evidence.length,
      },
      completedAt: new Date(),
    });

    await updateAnalysisRunStatus(run.id, { currentStep: "impact_analysis" });
    let impacts = [] as NonNullable<
      ReturnType<typeof skillRegistry.changeImpact>["data"]
    >["impacts"];
    const allEvidence = [...analysisData.evidence];

    if (baseCommit && (!input.localFiles || input.localFiles.length === 0)) {
      const changed =
        provider === "gitlab"
          ? await compareGitLabCommits(
              input.repository.fullPath,
              baseCommit.sha,
              targetCommit.sha,
              providerToken,
              baseUrl
            )
          : await compareGitHubCommits(
              input.repository.ownerName,
              input.repository.repositoryName,
              baseCommit.sha,
              targetCommit.sha,
              providerToken
            );

      const impactRes = skillRegistry.changeImpact({
        changedFiles: changed,
        commitSha: targetCommit.sha,
      });
      impacts = impactRes.data?.impacts ?? [];
      allEvidence.push(...(impactRes.data?.evidence ?? []));
      await upsertAnalysisStep({
        analysisRunId: run.id,
        stepKey: "impact_analysis",
        status: "completed",
        outputSummary: { changedFilesCount: impacts.length },
        completedAt: new Date(),
      });
    } else {
      await upsertAnalysisStep({
        analysisRunId: run.id,
        stepKey: "impact_analysis",
        status: "skipped",
        outputSummary: { reason: "No base commit diff requested" },
        completedAt: new Date(),
      });
    }

    await updateAnalysisRunStatus(run.id, { currentStep: "generating" });
    const generationMode = input.generationMode ?? "deterministic";
    const genRes = skillRegistry.documentationGeneration({
      repositoryFullName: input.repository.fullPath,
      commitSha: targetCommit.sha,
      baseCommitSha: baseCommit?.sha ?? null,
      refName: input.refName ?? input.repository.defaultBranch,
      facts: analysisData.facts,
      evidence: allEvidence,
      impacts,
      skippedFiles: analysisData.skippedFiles,
    });
    const deterministicDraft = genRes.data!;

    let aiDraftPayload:
      | (ReturnType<typeof skillRegistry.documentationGeneration>["data"] & {
          fallbackUsed: boolean;
          durationMs?: number;
        })
      | null = null;
    let aiWarnings: string[] = [];

    if (generationMode === "ai") {
      const aiRes = await runAiDocumentationGenerationSkill({
        repositoryFullName: input.repository.fullPath,
        commitSha: targetCommit.sha,
        baseCommitSha: baseCommit?.sha ?? null,
        refName: input.refName ?? input.repository.defaultBranch,
        facts: analysisData.facts,
        evidence: allEvidence,
        impacts,
        skippedFiles: analysisData.skippedFiles,
      });
      aiDraftPayload = aiRes.data ?? null;
      aiWarnings = aiRes.warnings;
    }

    const activeDraftForVerification =
      aiDraftPayload && !aiDraftPayload.fallbackUsed
        ? aiDraftPayload
        : deterministicDraft;

    await upsertAnalysisStep({
      analysisRunId: run.id,
      stepKey: "generating",
      status: "completed",
      outputSummary: {
        generationMode,
        contentHash: activeDraftForVerification.contentHash,
        generatorVersion: activeDraftForVerification.generatorVersion,
        fallbackUsed: aiDraftPayload?.fallbackUsed ?? false,
        warnings: aiWarnings,
        durationMs: aiDraftPayload?.durationMs ?? null,
      },
      completedAt: new Date(),
    });

    await updateAnalysisRunStatus(run.id, { currentStep: "verifying" });
    const verifyRes = skillRegistry.documentationVerification({
      markdown: activeDraftForVerification.contentMarkdown,
      facts: analysisData.facts,
      evidence: allEvidence,
    });
    const checks = verifyRes.data ?? [];

    await insertAnalysisArtifacts({
      analysisRunId: run.id,
      repositoryId: input.repository.id,
      commitId: targetCommit.id,
      evidence: allEvidence,
      facts: analysisData.facts,
      impacts,
      draft: deterministicDraft,
    });

    if (aiDraftPayload && !aiDraftPayload.fallbackUsed) {
      await insertAdditionalDocumentationDraft({
        analysisRunId: run.id,
        contentMarkdown: aiDraftPayload.contentMarkdown,
        contentHash: aiDraftPayload.contentHash,
        generatorVersion: aiDraftPayload.generatorVersion,
      });
    }

    await replaceVerificationChecksForRun(run.id, checks);

    await upsertAnalysisStep({
      analysisRunId: run.id,
      stepKey: "verifying",
      status: "completed",
      outputSummary: {
        checksCount: checks.length,
        failedCount: checks.filter((c) => c.status === "failed").length,
      },
      completedAt: new Date(),
    });

    await updateAnalysisRunStatus(run.id, {
      status: "awaiting_review",
      currentStep: "awaiting_review",
    });

    await createAuditLog({
      workspaceId: input.workspaceId,
      actorUserId: input.userId,
      action: "analysis.completed_draft",
      entityType: "analysis_run",
      entityId: run.id,
      details: {
        repositoryId: input.repository.id,
        provider,
        commitSha: targetCommit.sha,
      },
    });

    return getAnalysisRunDetail(run.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analysis failed";
    await updateAnalysisRunStatus(run.id, {
      status: "failed",
      errorSummary: message,
      completedAt: new Date(),
    });
    throw error;
  }
}
