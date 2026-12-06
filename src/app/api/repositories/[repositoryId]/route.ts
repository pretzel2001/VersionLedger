import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRepositoryAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { listAnalysisRunsByRepository } from "@/lib/db/queries/analysis-queries";
import { listSnapshotsByRepository } from "@/lib/db/queries/documentation-queries";
import {
  listCommitsByRepository,
  listRefsByRepository,
  updateRepository,
} from "@/lib/db/queries/repository-queries";
import { createAuditLog } from "@/lib/db/queries/workspace-queries";
import { uuidSchema } from "@/lib/security/validation";
import { toErrorResponse } from "@/lib/shared/errors";

const patchRepositorySchema = z.object({
  defaultBranch: z.string().trim().min(1).max(255).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ repositoryId: string }> }
) {
  try {
    const session = await requireSession();
    const { repositoryId } = await context.params;
    uuidSchema.parse(repositoryId);

    const repository = await requireRepositoryAccess(
      session.userId,
      session.workspaceId,
      repositoryId
    );

    const [commits, refs, analysisRuns, snapshots] = await Promise.all([
      listCommitsByRepository(repositoryId),
      listRefsByRepository(repositoryId),
      listAnalysisRunsByRepository(repositoryId),
      listSnapshotsByRepository(repositoryId),
    ]);

    return NextResponse.json({
      repository,
      commits,
      refs,
      analysisRuns,
      snapshots,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ repositoryId: string }> }
) {
  try {
    const session = await requireSession();
    const { repositoryId } = await context.params;
    uuidSchema.parse(repositoryId);

    await requireRepositoryAccess(
      session.userId,
      session.workspaceId,
      repositoryId
    );

    const body = patchRepositorySchema.parse(await request.json());
    const repository = await updateRepository(
      repositoryId,
      session.workspaceId,
      body
    );

    return NextResponse.json({ repository });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ repositoryId: string }> }
) {
  try {
    const session = await requireSession();
    const { repositoryId } = await context.params;
    uuidSchema.parse(repositoryId);

    const existing = await requireRepositoryAccess(
      session.userId,
      session.workspaceId,
      repositoryId
    );

    const repository = await updateRepository(repositoryId, session.workspaceId, {
      isActive: false,
    });

    await createAuditLog({
      workspaceId: session.workspaceId,
      actorUserId: session.userId,
      action: "repository.removed",
      entityType: "repository",
      entityId: repositoryId,
      details: { fullPath: existing.fullPath, provider: existing.provider },
    });

    return NextResponse.json({ repository });
  } catch (error) {
    return toErrorResponse(error);
  }
}
