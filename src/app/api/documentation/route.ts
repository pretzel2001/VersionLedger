import { NextResponse } from "next/server";
import { runSnapshotManagementSkill } from "@/lib/agents/skills/snapshot-management";
import {
  requireAnalysisRunAccess,
  requireRepositoryAccess,
  requireWorkspaceAccess,
} from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import {
  listSnapshotsByRepository,
  listSnapshotsForWorkspace,
} from "@/lib/db/queries/documentation-queries";
import { publishSnapshotSchema, uuidSchema } from "@/lib/security/validation";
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
      const snapshots = await listSnapshotsByRepository(repositoryId);
      return NextResponse.json({ snapshots });
    }

    await requireWorkspaceAccess(session.userId, session.workspaceId);
    const snapshots = await listSnapshotsForWorkspace(session.workspaceId);
    return NextResponse.json({ snapshots });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = publishSnapshotSchema.parse(await request.json());

    await requireAnalysisRunAccess(
      session.userId,
      session.workspaceId,
      body.analysisRunId
    );

    const result = await runSnapshotManagementSkill({
      workspaceId: session.workspaceId,
      userId: session.userId,
      analysisRunId: body.analysisRunId,
      draftId: body.draftId,
      versionLabel: body.versionLabel,
      refName: body.refName,
      allowFailedChecks: body.allowFailedChecks,
    });

    return NextResponse.json({ snapshot: result.data }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
