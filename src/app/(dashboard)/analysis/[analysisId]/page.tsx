import Link from "next/link";
import { notFound } from "next/navigation";
import { AnalysisTimeline } from "@/components/analysis/AnalysisTimeline";
import { ChangeImpactPanel } from "@/components/analysis/ChangeImpactPanel";
import { DraftSwitcherPanel } from "@/components/analysis/DraftSwitcherPanel";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EvidencePanel } from "@/components/verification/EvidencePanel";
import { VerificationResultsList } from "@/components/verification/VerificationResultsList";
import { requireAnalysisRunAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { getAnalysisRunDetail } from "@/lib/db/queries/analysis-queries";
import { renderSafeMarkdownToHtml } from "@/lib/documentation/markdown-renderer";

export default async function AnalysisDetailPage({
  params,
}: {
  params: Promise<{ analysisId: string }>;
}) {
  const session = await requireSession();
  const { analysisId } = await params;

  try {
    await requireAnalysisRunAccess(
      session.userId,
      session.workspaceId,
      analysisId
    );
  } catch {
    notFound();
  }

  const detail = await getAnalysisRunDetail(analysisId);
  if (!detail || !detail.repository) {
    notFound();
  }

  const draftOptions = detail.drafts.map((d) => ({
    id: d.id,
    draftNumber: d.draftNumber,
    generatorVersion: d.generatorVersion,
    status: d.status,
    createdAt: d.createdAt.toISOString(),
    renderedHtml: renderSafeMarkdownToHtml(d.contentMarkdown),
  }));

  return (
    <div className="vl-stack">
      <div className="vl-row">
        <div>
          <h1 className="vl-h1">
            Analysis Run · {detail.repository.fullPath}
          </h1>
          <p className="vl-muted">
            Commit: <code>{detail.targetCommit?.sha ?? "unknown"}</code>
          </p>
        </div>
        <div className="vl-row">
          <StatusBadge status={detail.run.status} />
          <Link
            href={`/repositories/${detail.repository.id}`}
            className="vl-btn"
          >
            Back to Repository
          </Link>
        </div>
      </div>

      {detail.run.errorSummary && (
        <div className="vl-alert-error">{detail.run.errorSummary}</div>
      )}

      <DraftSwitcherPanel
        analysisRunId={detail.run.id}
        drafts={draftOptions}
        hasFailedChecks={detail.checks.some((c) => c.status === "failed")}
        alreadyCompleted={detail.run.status === "completed"}
      />

      <VerificationResultsList checks={detail.checks} />
      <AnalysisTimeline steps={detail.steps} />
      <ChangeImpactPanel impacts={detail.impacts} />
      <EvidencePanel evidence={detail.evidence} />
    </div>
  );
}
