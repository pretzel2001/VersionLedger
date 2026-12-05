import { NextResponse } from "next/server";
import { requireSnapshotAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { listNotificationDeliveriesForSnapshot } from "@/lib/db/queries/verification-queries";
import { renderSafeMarkdownToHtml } from "@/lib/documentation/markdown-renderer";
import { uuidSchema } from "@/lib/security/validation";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ snapshotId: string }> }
) {
  try {
    const session = await requireSession();
    const { snapshotId } = await context.params;
    uuidSchema.parse(snapshotId);

    const detail = await requireSnapshotAccess(
      session.userId,
      session.workspaceId,
      snapshotId
    );
    const deliveries = await listNotificationDeliveriesForSnapshot(snapshotId);

    return NextResponse.json({
      ...detail,
      renderedHtml: renderSafeMarkdownToHtml(detail.snapshot.contentMarkdown),
      deliveries,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
