import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAnalysisRunAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import {
  getAnalysisRunDetail,
  updateAnalysisRunStatus,
} from "@/lib/db/queries/analysis-queries";
import { uuidSchema } from "@/lib/security/validation";
import { ConflictError, toErrorResponse } from "@/lib/shared/errors";

const patchRunSchema = z.object({
  action: z.enum(["cancel"]),
});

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

    const detail = await getAnalysisRunDetail(analysisId);
    return NextResponse.json({ analysis: detail });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ analysisId: string }> }
) {
  try {
    const session = await requireSession();
    const { analysisId } = await context.params;
    uuidSchema.parse(analysisId);

    const { run } = await requireAnalysisRunAccess(
      session.userId,
      session.workspaceId,
      analysisId
    );

    const body = patchRunSchema.parse(await request.json());
    if (body.action === "cancel") {
      if (run.status === "completed") {
        throw new ConflictError("Completed analysis runs cannot be cancelled");
      }
      const updated = await updateAnalysisRunStatus(analysisId, {
        status: "cancelled",
        completedAt: new Date(),
      });
      return NextResponse.json({ run: updated });
    }

    return NextResponse.json({ run });
  } catch (error) {
    return toErrorResponse(error);
  }
}
