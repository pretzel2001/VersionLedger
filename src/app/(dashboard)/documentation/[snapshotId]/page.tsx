import Link from "next/link";
import { notFound } from "next/navigation";
import { DocumentationDownload } from "@/components/documentation/DocumentationDownload";
import { DocumentationViewer } from "@/components/documentation/DocumentationViewer";
import { TeamsNotificationSender } from "@/components/integrations/TeamsNotificationSender";
import { EvidencePanel } from "@/components/verification/EvidencePanel";
import { VerificationResultsList } from "@/components/verification/VerificationResultsList";
import { requireSnapshotAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import {
  listNotificationDeliveriesForSnapshot,
  listTeamsMappingsForWorkspace,
} from "@/lib/db/queries/verification-queries";
import { renderSafeMarkdownToHtml } from "@/lib/documentation/markdown-renderer";

export default async function SnapshotDetailPage({
  params,
}: {
  params: Promise<{ snapshotId: string }>;
}) {
  const session = await requireSession();
  const { snapshotId } = await params;

  let detail;
  try {
    detail = await requireSnapshotAccess(
      session.userId,
      session.workspaceId,
      snapshotId
    );
  } catch {
    notFound();
  }

  const [allMappings, deliveries] = await Promise.all([
    listTeamsMappingsForWorkspace(session.workspaceId),
    listNotificationDeliveriesForSnapshot(snapshotId),
  ]);

  const repoMappings = allMappings.filter(
    (m) => m.repositoryId === detail.repository.id
  );
  const renderedHtml = renderSafeMarkdownToHtml(detail.snapshot.contentMarkdown);

  return (
    <div className="vl-stack">
      <div className="vl-row">
        <div>
          <h1 className="vl-h1">
            {detail.repository.fullPath} ·{" "}
            {detail.snapshot.versionLabel ?? `v${detail.snapshot.snapshotNumber}`}
          </h1>
          <p className="vl-muted">
            Commit: <code>{detail.commit.sha}</code> · Hash:{" "}
            <code>{detail.snapshot.contentHash.slice(0, 12)}</code> · Generator:{" "}
            <code>{detail.draft.generatorVersion ?? "deterministic"}</code>
          </p>
        </div>
        <div className="vl-row">
          <span className="vl-badge">
            {detail.draft.generatorVersion?.startsWith("ollama:") ||
            detail.draft.generatorVersion?.startsWith("openrouter:")
              ? `AI-Generated (${detail.draft.generatorVersion})`
              : `Parsed (${detail.draft.generatorVersion ?? "deterministic"})`}
          </span>
          <DocumentationDownload snapshotId={detail.snapshot.id} />
          <Link href="/documentation" className="vl-btn">
            All Snapshots
          </Link>
        </div>
      </div>

      <DocumentationViewer renderedHtml={renderedHtml} />

      <TeamsNotificationSender
        snapshotId={detail.snapshot.id}
        mappings={repoMappings}
        deliveries={deliveries}
      />

      <VerificationResultsList checks={detail.checks} />
      <EvidencePanel evidence={detail.evidence} />
    </div>
  );
}
