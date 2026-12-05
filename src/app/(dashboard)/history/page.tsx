import Link from "next/link";
import { VersionComparison } from "@/components/history/VersionComparison";
import { EmptyState } from "@/components/shared/EmptyState";
import { requireSession } from "@/lib/auth/session";
import { listSnapshotsForWorkspace } from "@/lib/db/queries/documentation-queries";

export default async function HistoryPage() {
  const session = await requireSession();
  const snapshots = await listSnapshotsForWorkspace(session.workspaceId, 50);

  const options = snapshots.map((s) => ({
    id: s.id,
    repositoryId: s.repositoryId,
    repositoryName: s.repositoryName,
    ownerName: s.ownerName,
    snapshotNumber: s.snapshotNumber,
    versionLabel: s.versionLabel,
    commitSha: s.commitSha,
    publishedAt: s.publishedAt.toISOString(),
  }));

  return (
    <div className="vl-stack">
      <div>
        <h1 className="vl-h1">Snapshot History & Comparison</h1>
        <p className="vl-muted">
          Track immutable documentation versions across commits and compare Markdown changes.
        </p>
      </div>

      {snapshots.length === 0 ? (
        <EmptyState
          title="No snapshot history yet"
          description="Publish documentation snapshots from an analysis run to compare revisions over time."
        />
      ) : (
        <>
          <VersionComparison snapshots={options} />
          <div className="vl-card">
            <h2 className="vl-h2">Version Timeline</h2>
            <table className="vl-table">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Repository</th>
                  <th>Commit</th>
                  <th>Published</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((s) => (
                  <tr key={s.id}>
                    <td>{s.versionLabel ?? `v${s.snapshotNumber}`}</td>
                    <td>
                      {s.ownerName}/{s.repositoryName}
                    </td>
                    <td>
                      <code>{s.commitSha.slice(0, 12)}</code>
                    </td>
                    <td className="vl-muted">
                      {new Date(s.publishedAt).toLocaleString()}
                    </td>
                    <td>
                      <Link href={`/documentation/${s.id}`}>Inspect</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
