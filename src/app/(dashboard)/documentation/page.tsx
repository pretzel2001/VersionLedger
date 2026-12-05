import Link from "next/link";
import { DocumentationDownload } from "@/components/documentation/DocumentationDownload";
import { EmptyState } from "@/components/shared/EmptyState";
import { requireSession } from "@/lib/auth/session";
import { listSnapshotsForWorkspace } from "@/lib/db/queries/documentation-queries";

export default async function DocumentationListPage() {
  const session = await requireSession();
  const snapshots = await listSnapshotsForWorkspace(session.workspaceId);

  return (
    <div className="vl-stack">
      <div>
        <h1 className="vl-h1">Documentation Snapshots</h1>
        <p className="vl-muted">
          Immutable, commit-pinned documentation versions published after review.
        </p>
      </div>

      {snapshots.length === 0 ? (
        <EmptyState
          title="No published snapshots yet"
          description="Run an analysis on a repository and approve the generated draft to publish your first immutable snapshot."
        />
      ) : (
        <div className="vl-card">
          <table className="vl-table">
            <thead>
              <tr>
                <th>Repository</th>
                <th>Version</th>
                <th>Commit SHA</th>
                <th>Published</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {snapshots.map((snap) => (
                <tr key={snap.id}>
                  <td>
                    {snap.ownerName}/{snap.repositoryName}
                  </td>
                  <td>{snap.versionLabel ?? `v${snap.snapshotNumber}`}</td>
                  <td>
                    <code>{snap.commitSha.slice(0, 12)}</code>
                  </td>
                  <td className="vl-muted">
                    {new Date(snap.publishedAt).toLocaleString()}
                  </td>
                  <td className="vl-row">
                    <Link href={`/documentation/${snap.id}`} className="vl-btn">
                      View
                    </Link>
                    <DocumentationDownload snapshotId={snap.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
