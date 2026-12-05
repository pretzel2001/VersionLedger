import Link from "next/link";
import { notFound } from "next/navigation";
import { AnalysisRunButton } from "@/components/analysis/AnalysisRunButton";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { requireRepositoryAccess } from "@/lib/auth/permissions";
import { requireSession } from "@/lib/auth/session";
import { listAnalysisRunsByRepository } from "@/lib/db/queries/analysis-queries";
import { listSnapshotsByRepository } from "@/lib/db/queries/documentation-queries";
import {
  listCommitsByRepository,
  listRefsByRepository,
} from "@/lib/db/queries/repository-queries";

export default async function RepositoryDetailPage({
  params,
}: {
  params: Promise<{ repositoryId: string }>;
}) {
  const session = await requireSession();
  const { repositoryId } = await params;

  let repository;
  try {
    repository = await requireRepositoryAccess(
      session.userId,
      session.workspaceId,
      repositoryId
    );
  } catch {
    notFound();
  }

  const [commits, refs, runs, snapshots] = await Promise.all([
    listCommitsByRepository(repositoryId),
    listRefsByRepository(repositoryId),
    listAnalysisRunsByRepository(repositoryId),
    listSnapshotsByRepository(repositoryId),
  ]);

  return (
    <div className="vl-stack">
      <div className="vl-row">
        <div>
          <h1 className="vl-h1">
            {repository.ownerName}/{repository.repositoryName}
          </h1>
          <p className="vl-muted">
            Default branch: <code>{repository.defaultBranch ?? "main"}</code> ·{" "}
            {repository.description ?? "No description"}
          </p>
        </div>
        <Link href="/repositories" className="vl-btn">
          Back to Repositories
        </Link>
      </div>

      <AnalysisRunButton
        repositoryId={repository.id}
        defaultBranch={repository.defaultBranch ?? "main"}
      />

      <div className="vl-grid-2">
        <div className="vl-card">
          <h2 className="vl-h2">Analysis Runs ({runs.length})</h2>
          {runs.length === 0 ? (
            <p className="vl-muted">No analysis runs recorded yet.</p>
          ) : (
            <table className="vl-table">
              <thead>
                <tr>
                  <th>Commit</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td>
                      <code>{run.targetSha.slice(0, 10)}</code>
                    </td>
                    <td>
                      <StatusBadge status={run.status} />
                    </td>
                    <td>
                      <Link href={`/analysis/${run.id}`}>Open</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="vl-card">
          <h2 className="vl-h2">Published Snapshots ({snapshots.length})</h2>
          {snapshots.length === 0 ? (
            <p className="vl-muted">No snapshots published yet.</p>
          ) : (
            <table className="vl-table">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Commit</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((snap) => (
                  <tr key={snap.id}>
                    <td>{snap.versionLabel ?? `v${snap.snapshotNumber}`}</td>
                    <td>
                      <code>{snap.commitSha.slice(0, 10)}</code>
                    </td>
                    <td>
                      <Link href={`/documentation/${snap.id}`}>View</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="vl-card">
        <h2 className="vl-h2">Tracked Commits ({commits.length}) & Refs ({refs.length})</h2>
        {commits.length === 0 ? (
          <p className="vl-muted">Commits are recorded automatically when you run an analysis.</p>
        ) : (
          <table className="vl-table">
            <thead>
              <tr>
                <th>SHA</th>
                <th>Message</th>
                <th>Author</th>
              </tr>
            </thead>
            <tbody>
              {commits.map((c) => (
                <tr key={c.id}>
                  <td>
                    <code>{c.sha.slice(0, 12)}</code>
                  </td>
                  <td>{c.commitMessage ?? "—"}</td>
                  <td className="vl-muted">{c.authorName ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
