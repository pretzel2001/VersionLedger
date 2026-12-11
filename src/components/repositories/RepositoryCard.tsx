"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRightIcon, TrashIcon } from "../shared/Icons";
import { StatusBadge } from "../shared/StatusBadge";
import { ToastMessage } from "../shared/ToastMessage";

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
  const router = useRouter();
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRemove() {
    setRemoving(true);
    setError(null);
    try {
      const res = await fetch(`/api/repositories/${repo.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Failed to remove repository");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error removing repository");
    } finally {
      setRemoving(false);
    }
  }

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
      <ToastMessage
        message={error}
        variant="error"
        onDismiss={() => setError(null)}
      />
      <div className="vl-row">
        <span className="vl-muted">
          Branch: <code>{repo.defaultBranch ?? "main"}</code>
        </span>
        <div className="vl-row" style={{ gap: "8px" }}>
          <Link href={`/repositories/${repo.id}`} className="vl-btn">
            <span>Open & Analyse</span>
            <ArrowRightIcon size={14} />
          </Link>
          <button
            type="button"
            onClick={handleRemove}
            disabled={removing}
            className="vl-btn vl-btn-danger"
          >
            <TrashIcon size={14} />
            <span>{removing ? "Removing..." : "Remove"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
