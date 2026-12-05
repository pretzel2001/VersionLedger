import { NextResponse } from "next/server";
import { requireSnapshotAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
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

    const safeRepoName = detail.repository.repositoryName.replace(/[^A-Za-z0-9_.-]/g, "_");
    const filename = `${safeRepoName}-${detail.snapshot.versionLabel ?? `v${detail.snapshot.snapshotNumber}`}-${detail.commit.sha.slice(0, 8)}.md`;

    return new NextResponse(detail.snapshot.contentMarkdown, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
