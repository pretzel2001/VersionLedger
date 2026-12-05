import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth/session";
import {
  createWorkspaceWithOwner,
  getWorkspacesForUser,
  listAuditLogsForWorkspace,
  listSafeIntegrationsForWorkspace,
} from "@/lib/db/queries/workspace-queries";
import { createWorkspaceSchema } from "@/lib/security/validation";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET() {
  try {
    const session = await requireSession();
    const [workspaces, integrations, auditLogs] = await Promise.all([
      getWorkspacesForUser(session.userId),
      listSafeIntegrationsForWorkspace(session.workspaceId),
      listAuditLogsForWorkspace(session.workspaceId, 20),
    ]);

    return NextResponse.json({
      activeWorkspaceId: session.workspaceId,
      workspaces,
      integrations,
      auditLogs,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = createWorkspaceSchema.parse(await request.json());
    const workspace = await createWorkspaceWithOwner({
      name: body.name,
      ownerUserId: session.userId,
    });
    return NextResponse.json({ workspace }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
