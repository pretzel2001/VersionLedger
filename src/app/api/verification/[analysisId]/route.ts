import { NextResponse } from "next/server";
import { requireAnalysisRunAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { getAnalysisRunDetail } from "@/lib/db/queries/analysis-queries";
import {
  listVerificationChecksByRun,
  replaceVerificationChecksForRun,
} from "@/lib/db/queries/verification-queries";
import { uuidSchema, verifyDraftBodySchema } from "@/lib/security/validation";
import { NotFoundError, toErrorResponse } from "@/lib/shared/errors";
import type { EvidenceKind, ExtractedEvidence, ExtractedFact } from "@/lib/shared/types";
import { runVerificationSuite } from "@/lib/verification/verification-runner";

export async function GET(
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

    const checks = await listVerificationChecksByRun(analysisId);
    return NextResponse.json({ checks });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(
  request: Request,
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

    let draftId: string | undefined;
    const rawText = await request.text();
    if (rawText.trim()) {
      const parsed = verifyDraftBodySchema.parse(JSON.parse(rawText));
      draftId = parsed?.draftId;
    }

    const detail = await getAnalysisRunDetail(analysisId);
    if (!detail || detail.drafts.length === 0) {
      throw new NotFoundError("No draft found for this analysis run");
    }

    const selectedDraft =
      (draftId ? detail.drafts.find((d) => d.id === draftId) : undefined) ??
      detail.drafts[0];

    const evidence: ExtractedEvidence[] = detail.evidence.map((e) => ({
      key: e.id,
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

    const generated = runVerificationSuite({
      markdown: selectedDraft.contentMarkdown,
      facts,
      evidence,
    });

    const checks = await replaceVerificationChecksForRun(analysisId, generated);
    return NextResponse.json({ checks, verifiedDraftId: selectedDraft.id });
  } catch (error) {
    return toErrorResponse(error);
  }
}
