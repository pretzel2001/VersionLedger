import { NextResponse } from "next/server";
import { runTeamsDistributionSkill } from "@/lib/agents/skills/teams-distribution";
import { requireSnapshotAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { listNotificationDeliveriesForSnapshot } from "@/lib/db/queries/verification-queries";
import { sendTeamsNotificationSchema, uuidSchema } from "@/lib/security/validation";
import { toErrorResponse, ValidationError } from "@/lib/shared/errors";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);
    const snapshotId = searchParams.get("snapshotId");
    if (!snapshotId) {
      throw new ValidationError("snapshotId query parameter is required");
    }
    uuidSchema.parse(snapshotId);

    await requireSnapshotAccess(session.userId, session.workspaceId, snapshotId);
    const deliveries = await listNotificationDeliveriesForSnapshot(snapshotId);
    return NextResponse.json({ deliveries });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = sendTeamsNotificationSchema.parse(await request.json());

    const detail = await requireSnapshotAccess(
      session.userId,
      session.workspaceId,
      body.snapshotId
    );

    const idempotencyKey =
      body.idempotencyKey ?? `${body.snapshotId}:${body.channelMappingId}`;

    const result = await runTeamsDistributionSkill({
      workspaceId: session.workspaceId,
      userId: session.userId,
      repositoryId: detail.repository.id,
      repositoryFullName: `${detail.repository.ownerName}/${detail.repository.repositoryName}`,
      snapshotId: detail.snapshot.id,
      versionLabel:
        detail.snapshot.versionLabel ?? `v${detail.snapshot.snapshotNumber}`,
      commitSha: detail.commit.sha,
      verificationSummary: detail.snapshot.verificationSummary,
      channelMappingId: body.channelMappingId,
      idempotencyKey,
    });

    return NextResponse.json(
      { delivery: result.data, errors: result.errors },
      { status: result.status === "failed" ? 502 : 200 }
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
