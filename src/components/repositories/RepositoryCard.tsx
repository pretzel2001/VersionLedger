import Link from "next/link";
import { StatusBadge } from "../shared/StatusBadge";

export interface RepositoryListItem {
  id: string;
  provider: string;
  fullPath: string;
  ownerName: string;
  repositoryName: string;
  description: string | null;
  defaultBranch: string | null;
  isPrivate: boolean;
  isActive: boolean;
}

export function RepositoryCard({ repo }: { repo: RepositoryListItem }) {
  return (
    <div className="vl-card vl-stack">
      <div className="vl-row">
        <Link
          href={`/repositories/${repo.id}`}
          style={{ fontWeight: 700, fontSize: "1.02rem" }}
        >
          {repo.fullPath}
        </Link>
        <div className="vl-row" style={{ gap: "6px" }}>
          <span className="vl-badge">{repo.provider}</span>
          <StatusBadge status={repo.isActive ? "active" : "revoked"} />
        </div>
      </div>
      <p className="vl-muted" style={{ margin: 0 }}>
        {repo.description ?? "No repository description"}
      </p>
      <div className="vl-row">
        <span className="vl-muted">
          Branch: <code>{repo.defaultBranch ?? "main"}</code>
        </span>
        <Link href={`/repositories/${repo.id}`} className="vl-btn">
          Open & Analyse
        </Link>
      </div>
    </div>
  );
}
