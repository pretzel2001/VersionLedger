import "server-only";

import { getAnalysisRunDetail } from "../db/queries/analysis-queries";
import { publishDraftAsSnapshot } from "../db/queries/documentation-queries";
import { createAuditLog } from "../db/queries/workspace-queries";
import { ConflictError, NotFoundError } from "../shared/errors";

export async function publishSnapshotService(input: {
  workspaceId: string;
  userId: string;
  analysisRunId: string;
  draftId: string;
  versionLabel?: string;
  refName?: string;
  allowFailedChecks?: boolean;
}) {
  const detail = await getAnalysisRunDetail(input.analysisRunId);
  if (!detail || !detail.repository) {
    throw new NotFoundError("Analysis run not found");
  }

  const failedChecks = detail.checks.filter((c) => c.status === "failed");
  if (failedChecks.length > 0 && !input.allowFailedChecks) {
    throw new ConflictError(
      `Analysis run has ${failedChecks.length} failed verification check(s). Pass allowFailedChecks=true after reviewing to publish anyway.`
    );
  }

  const summary = {
    passed: detail.checks.filter((c) => c.status === "passed").length,
    failed: failedChecks.length,
    not_run: detail.checks.filter((c) => c.status === "not_run").length,
    inconclusive: detail.checks.filter((c) => c.status === "inconclusive").length,
  };

  const claims = detail.facts.map((fact) => ({
    sectionName: fact.category,
    claimText: fact.statement,
    claimType: (fact.isInference ? "inferred" : "observed") as
      | "observed"
      | "inferred"
      | "unknown",
    confidence: fact.confidence as "high" | "medium" | "low",
    evidenceIds: [] as string[],
  }));

  const snapshot = await publishDraftAsSnapshot({
    analysisRunId: input.analysisRunId,
    draftId: input.draftId,
    publishedBy: input.userId,
    versionLabel: input.versionLabel,
    refName: input.refName,
    verificationSummary: summary,
    claims,
  });

  await createAuditLog({
    workspaceId: input.workspaceId,
    actorUserId: input.userId,
    action: "snapshot.published",
    entityType: "documentation_snapshot",
    entityId: snapshot.id,
    details: {
      repositoryId: snapshot.repositoryId,
      snapshotNumber: snapshot.snapshotNumber,
      verificationSummary: summary,
    },
  });

  return snapshot;
}
