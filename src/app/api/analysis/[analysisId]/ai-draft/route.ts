import { NextResponse } from "next/server";
import { runAiDocumentationGenerationSkill } from "@/lib/agents/skills/documentation-generation";
import { requireAnalysisRunAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import {
  getAnalysisRunDetail,
  insertAdditionalDocumentationDraft,
} from "@/lib/db/queries/analysis-queries";
import { replaceVerificationChecksForRun } from "@/lib/db/queries/verification-queries";
import { createAuditLog } from "@/lib/db/queries/workspace-queries";
import { renderSafeMarkdownToHtml } from "@/lib/documentation/markdown-renderer";
import { uuidSchema } from "@/lib/security/validation";
import { ExternalServiceError, NotFoundError, toErrorResponse } from "@/lib/shared/errors";
import type {
  EvidenceKind,
  ExtractedEvidence,
  ExtractedFact,
  ImpactRecord,
} from "@/lib/shared/types";
import { runVerificationSuite } from "@/lib/verification/verification-runner";

export async function POST(
  _request: Request,
  context: { params: Promise<{ analysisId: string }> }
) {
  try {
    const session = await requireSession();
    const { analysisId } = await context.params;
    uuidSchema.parse(analysisId);

    await requireAnalysisRunAccess(
      session.userId,
      session.workspaceId,
      analysisId
    );

    const detail = await getAnalysisRunDetail(analysisId);
    if (!detail || !detail.repository || !detail.targetCommit) {
      throw new NotFoundError("Analysis run not found");
    }

    const evidence: ExtractedEvidence[] = detail.evidence.map((e) => ({
      key: `${e.evidenceType}:${e.repositoryPath ?? "unknown"}:${e.lineStart ?? 0}`,
      evidenceType: e.evidenceType as EvidenceKind,
      repositoryPath: e.repositoryPath,
      lineStart: e.lineStart,
      lineEnd: e.lineEnd,
      contentHash: e.contentHash,
      description: e.description ?? "",
      metadata: e.metadata,
    }));

    const facts: ExtractedFact[] = detail.facts.map((f) => ({
      category: f.category as ExtractedFact["category"],
      subject: f.subject,
      statement: f.statement,
      confidence: f.confidence as ExtractedFact["confidence"],
      isInference: f.isInference,
      evidenceKeys: evidence.length > 0 ? [evidence[0].key] : [],
      metadata: f.metadata,
    }));

    const impacts: ImpactRecord[] = detail.impacts.map((i) => ({
      filePath: i.filePath,
      oldFilePath: i.oldFilePath,
      changeType: i.changeType as ImpactRecord["changeType"],
      impactType: i.impactType as ImpactRecord["impactType"],
      affectedSection: i.affectedSection,
      rationale: i.rationale ?? "",
      confidence: (i.confidence ?? "medium") as ImpactRecord["confidence"],
    }));

    const aiRes = await runAiDocumentationGenerationSkill({
      repositoryFullName: detail.repository.fullPath,
      commitSha: detail.targetCommit.sha,
      baseCommitSha: detail.baseCommit?.sha ?? null,
      facts,
      evidence,
      impacts,
      skippedFiles: [],
    });

    if (!aiRes.data || aiRes.data.fallbackUsed) {
      throw new ExternalServiceError(
        aiRes.warnings[0] ?? "Ollama could not generate an AI draft"
      );
    }

    const draft = await insertAdditionalDocumentationDraft({
      analysisRunId: analysisId,
      contentMarkdown: aiRes.data.contentMarkdown,
      contentHash: aiRes.data.contentHash,
      generatorVersion: aiRes.data.generatorVersion,
    });

    const checks = await replaceVerificationChecksForRun(
      analysisId,
      runVerificationSuite({
        markdown: draft.contentMarkdown,
        facts,
        evidence,
      })
    );

    await createAuditLog({
      workspaceId: session.workspaceId,
      actorUserId: session.userId,
      action: "analysis.ai_draft_generated",
      entityType: "documentation_draft",
      entityId: draft.id,
      details: {
        analysisRunId: analysisId,
        generatorVersion: draft.generatorVersion,
        durationMs: aiRes.data.durationMs ?? null,
      },
    });

    return NextResponse.json(
      {
        draft,
        renderedHtml: renderSafeMarkdownToHtml(draft.contentMarkdown),
        checks,
      },
      { status: 201 }
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
