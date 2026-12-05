import { NextResponse } from "next/server";
import { requireSnapshotAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { renderMarkdownToPdfBuffer } from "@/lib/documentation/pdf-generator";
import { uuidSchema } from "@/lib/security/validation";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET(
  request: Request,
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

    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") === "pdf" ? "pdf" : "md";

    const safeRepoName = detail.repository.repositoryName.replace(
      /[^A-Za-z0-9_.-]/g,
      "_"
    );
    const baseName = `${safeRepoName}-${detail.snapshot.versionLabel ?? `v${detail.snapshot.snapshotNumber}`}-${detail.commit.sha.slice(0, 8)}`;

    if (format === "pdf") {
      const pdfBuffer = renderMarkdownToPdfBuffer(detail.snapshot.contentMarkdown);
      return new NextResponse(new Uint8Array(pdfBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${baseName}.pdf"`,
        },
      });
    }

    return new NextResponse(detail.snapshot.contentMarkdown, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${baseName}.md"`,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
