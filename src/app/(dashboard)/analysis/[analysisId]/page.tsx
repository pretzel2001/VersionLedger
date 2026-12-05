import Link from "next/link";
import { notFound } from "next/navigation";
import { AnalysisTimeline } from "@/components/analysis/AnalysisTimeline";
import { ChangeImpactPanel } from "@/components/analysis/ChangeImpactPanel";
import { PublishDraftActions } from "@/components/analysis/PublishDraftActions";
import { DocumentationViewer } from "@/components/documentation/DocumentationViewer";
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

  const latestDraft = detail.drafts[0] ?? null;
  const renderedHtml = latestDraft
    ? renderSafeMarkdownToHtml(latestDraft.contentMarkdown)
    : "<p>No draft generated.</p>";

  return (
    <div className="vl-stack">
      <div className="vl-row">
        <div>
          <h1 className="vl-h1">
            Analysis Run · {detail.repository.ownerName}/
            {detail.repository.repositoryName}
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

      <PublishDraftActions
        analysisRunId={detail.run.id}
        draftId={latestDraft?.id ?? null}
        hasFailedChecks={detail.checks.some((c) => c.status === "failed")}
        alreadyCompleted={detail.run.status === "completed"}
      />

      <VerificationResultsList checks={detail.checks} />
      <AnalysisTimeline steps={detail.steps} />
      <ChangeImpactPanel impacts={detail.impacts} />
      <EvidencePanel evidence={detail.evidence} />

      <div className="vl-stack">
        <h2 className="vl-h2">Generated Documentation Draft</h2>
        <DocumentationViewer renderedHtml={renderedHtml} />
      </div>
    </div>
  );
}
