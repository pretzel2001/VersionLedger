import Link from "next/link";
import { StatusBadge } from "../shared/StatusBadge";

export interface RecentRunRow {
  id: string;
  repositoryName: string;
  ownerName: string;
  targetSha: string;
  status: string;
  createdAt: Date | string;
}

export function RecentActivity({ runs }: { runs: RecentRunRow[] }) {
  if (runs.length === 0) {
    return (
      <div id="recent-analysis-runs" className="vl-card">
        <h2 className="vl-h2">Recent Analysis Runs</h2>
        <p className="vl-muted">
          No analysis runs yet. Connect a repository and trigger your first commit-pinned analysis.
        </p>
      </div>
    );
  }

  return (
    <div id="recent-analysis-runs" className="vl-card">
      <h2 className="vl-h2">Recent Analysis Runs</h2>
      <table className="vl-table">
        <thead>
          <tr>
            <th>Repository</th>
            <th>Commit</th>
            <th>Status</th>
            <th>Started</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr key={run.id}>
              <td>
                {run.ownerName}/{run.repositoryName}
              </td>
              <td>
                <code>{run.targetSha.slice(0, 10)}</code>
              </td>
              <td>
                <StatusBadge status={run.status} />
              </td>
              <td className="vl-muted">
                {new Date(run.createdAt).toLocaleString()}
              </td>
              <td>
                <Link href={`/analysis/${run.id}`}>Inspect</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
