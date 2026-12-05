import { NextResponse } from "next/server";
import { runAnalysisWorkflow } from "@/lib/agents/orchestrator";
import { requireRepositoryAccess, requireWorkspaceAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import {
  listAnalysisRunsByRepository,
  listAnalysisRunsForWorkspace,
} from "@/lib/db/queries/analysis-queries";
import { createAnalysisRunSchema, uuidSchema } from "@/lib/security/validation";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);
    const repositoryId = searchParams.get("repositoryId");

    if (repositoryId) {
      uuidSchema.parse(repositoryId);
      await requireRepositoryAccess(
        session.userId,
        session.workspaceId,
        repositoryId
      );
      const runs = await listAnalysisRunsByRepository(repositoryId);
      return NextResponse.json({ analysisRuns: runs });
    }

    await requireWorkspaceAccess(session.userId, session.workspaceId);
    const runs = await listAnalysisRunsForWorkspace(session.workspaceId);
    return NextResponse.json({ analysisRuns: runs });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = createAnalysisRunSchema.parse(await request.json());

    const repository = await requireRepositoryAccess(
      session.userId,
      session.workspaceId,
      body.repositoryId
    );

    const detail = await runAnalysisWorkflow({
      workspaceId: session.workspaceId,
      userId: session.userId,
      repository,
      refName: body.refName,
      refType: body.refType,
      targetSha: body.targetSha,
      baseSha: body.baseSha,
      generationMode: body.generationMode,
      idempotencyKey: body.idempotencyKey,
      localFiles: body.localFiles,
    });

    return NextResponse.json({ analysis: detail }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
