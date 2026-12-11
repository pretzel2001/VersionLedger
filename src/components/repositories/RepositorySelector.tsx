"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowRightIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
} from "../shared/Icons";
import { ToastMessage } from "../shared/ToastMessage";

interface RemoteRepoItem {
  provider: "github" | "gitlab";
  id: string;
  ownerName: string;
  name: string;
  fullPath: string;
  defaultBranch: string;
  description: string | null;
  isPrivate: boolean;
  webUrl: string;
}

export interface ConnectedRepoSummary {
  id: string;
  provider: string;
  externalRepositoryId: string;
  fullPath: string;
}

export function RepositorySelector({
  connectedRepos = [],
}: {
  connectedRepos?: ConnectedRepoSummary[];
}) {
  const router = useRouter();
  const [provider, setProvider] = useState<"github" | "gitlab">("github");
  const [ownerName, setOwnerName] = useState("");
  const [repositoryName, setRepositoryName] = useState("");
  const [defaultBranch, setDefaultBranch] = useState("main");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [removingKey, setRemovingKey] = useState<string | null>(null);
  const [loadingProvider, setLoadingProvider] = useState<"github" | "gitlab" | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [toastSuccess, setToastSuccess] = useState<string | null>(null);
  const [remoteRepos, setRemoteRepos] = useState<RemoteRepoItem[]>([]);
  const [remoteMessage, setRemoteMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [visibilityFilter, setVisibilityFilter] = useState<
    "all" | "public" | "private"
  >("all");

  const filteredRepos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return remoteRepos.filter((r) => {
      if (visibilityFilter === "public" && r.isPrivate) return false;
      if (visibilityFilter === "private" && !r.isPrivate) return false;
      if (!q) return true;
      return (
        r.fullPath.toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [remoteRepos, searchQuery, visibilityFilter]);

  function findConnectedMatch(r: RemoteRepoItem): ConnectedRepoSummary | null {
    return (
      connectedRepos.find(
        (c) =>
          c.provider === r.provider &&
          (c.externalRepositoryId === r.id ||
            c.fullPath.toLowerCase() === r.fullPath.toLowerCase())
      ) ?? null
    );
  }

  async function saveAndOpenRepository(input: {
    provider: "github" | "gitlab";
    ownerName: string;
    repositoryName: string;
    fullPath?: string;
    defaultBranch: string;
    description?: string | null;
    externalRepositoryId?: string;
    webUrl?: string;
    isPrivate?: boolean;
  }) {
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/repositories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: input.provider,
          ownerName: input.ownerName,
          repositoryName: input.repositoryName,
          fullPath: input.fullPath,
          defaultBranch: input.defaultBranch || "main",
          description: input.description || undefined,
          externalRepositoryId: input.externalRepositoryId,
          webUrl: input.webUrl,
          isPrivate: input.isPrivate,
        }),
      });
      const data = (await res.json()) as {
        repository?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.repository?.id) {
        setError(data.error ?? "Failed to save repository");
        return;
      }
      router.push(`/repositories/${data.repository.id}`);
      router.refresh();
    } catch {
      setError("Network error saving repository");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemoveFromPicker(
    r: RemoteRepoItem,
    connectedMatch: ConnectedRepoSummary | null
  ) {
    const key = `${r.provider}:${r.id}`;
    if (!connectedMatch) {
      setRemoteRepos((prev) =>
        prev.filter((item) => !(item.provider === r.provider && item.id === r.id))
      );
      return;
    }

    setRemovingKey(key);
    setError(null);
    try {
      const res = await fetch(`/api/repositories/${connectedMatch.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? `Failed to remove ${r.fullPath}`);
        return;
      }
      setRemoteRepos((prev) =>
        prev.filter((item) => !(item.provider === r.provider && item.id === r.id))
      );
      setToastSuccess(`Removed ${r.fullPath} from workspace.`);
      router.refresh();
    } catch {
      setError(`Network error removing ${r.fullPath}`);
    } finally {
      setRemovingKey(null);
    }
  }

  async function handleAddRepository(e: React.FormEvent) {
    e.preventDefault();
    await saveAndOpenRepository({
      provider,
      ownerName,
      repositoryName,
      fullPath: `${ownerName}/${repositoryName}`,
      defaultBranch,
      description,
    });
  }

  async function loadProviderRepos(targetProvider: "github" | "gitlab") {
    setProvider(targetProvider);
    setLoadingProvider(targetProvider);
    setRemoteMessage(null);
    setError(null);
    setSearchQuery("");
    setVisibilityFilter("all");

    const endpoint =
      targetProvider === "gitlab"
        ? "/api/gitlab/repositories"
        : "/api/github/repositories";

    try {
      const res = await fetch(endpoint);
      const data = (await res.json()) as {
        repositories?: Array<{
          id: number | string;
          ownerName: string;
          name: string;
          fullName?: string;
          fullPath?: string;
          defaultBranch: string;
          description: string | null;
          isPrivate: boolean;
          htmlUrl?: string;
          webUrl?: string;
        }>;
        message?: string;
        error?: string;
      };

      if (!res.ok) {
        setRemoteMessage(
          data.error ?? `Failed to load ${targetProvider} repositories`
        );
        return;
      }

      const mapped: RemoteRepoItem[] = (data.repositories ?? []).map((r) => ({
        provider: targetProvider,
        id: String(r.id),
        ownerName: r.ownerName,
        name: r.name,
        fullPath: r.fullPath ?? r.fullName ?? `${r.ownerName}/${r.name}`,
        defaultBranch: r.defaultBranch,
        description: r.description,
        isPrivate: r.isPrivate,
        webUrl: r.webUrl ?? r.htmlUrl ?? "",
      }));

      setRemoteRepos(mapped);
      if (data.message) setRemoteMessage(data.message);
    } catch {
      setRemoteMessage(`Network error loading ${targetProvider} repositories`);
    } finally {
      setLoadingProvider(null);
    }
  }

  return (
    <div className="vl-card vl-stack">
      <div className="vl-row">
        <div>
          <h2 className="vl-h2">Connect Repository (GitHub & GitLab)</h2>
          <p className="vl-muted" style={{ margin: 0 }}>
            Loads both public and private repos when a GitHub or GitLab token is connected.
          </p>
        </div>
        <div className="vl-row">
          <button
            type="button"
            disabled={loadingProvider !== null}
            onClick={() => loadProviderRepos("github")}
            className="vl-btn"
          >
            <RefreshIcon
              size={14}
              className={loadingProvider === "github" ? "vl-spin" : undefined}
            />
            <span>
              {loadingProvider === "github"
                ? "Loading GitHub..."
                : "Load from GitHub Token"}
            </span>
          </button>
          <button
            type="button"
            disabled={loadingProvider !== null}
            onClick={() => loadProviderRepos("gitlab")}
            className="vl-btn"
          >
            <RefreshIcon
              size={14}
              className={loadingProvider === "gitlab" ? "vl-spin" : undefined}
            />
            <span>
              {loadingProvider === "gitlab"
                ? "Loading GitLab..."
                : "Load from GitLab Token"}
            </span>
          </button>
        </div>
      </div>

      <ToastMessage
        message={error}
        variant="error"
        onDismiss={() => setError(null)}
      />
      {remoteMessage && <div className="vl-muted">{remoteMessage}</div>}
      <ToastMessage
        message={toastSuccess}
        variant="success"
        onDismiss={() => setToastSuccess(null)}
      />

      {remoteRepos.length > 0 && (
        <div className="vl-repo-picker">
          <div className="vl-repo-picker-toolbar">
            <input
              type="search"
              className="vl-input"
              style={{ maxWidth: "280px" }}
              placeholder="Filter repositories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <div className="vl-row" style={{ gap: "6px" }}>
              {(["all", "public", "private"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setVisibilityFilter(tab)}
                  className={`vl-btn ${
                    visibilityFilter === tab ? "vl-btn-primary" : ""
                  }`}
                  style={{ padding: "5px 10px", fontSize: "0.8rem" }}
                >
                  {tab === "all"
                    ? `All (${remoteRepos.length})`
                    : tab === "public"
                      ? `Public (${remoteRepos.filter((r) => !r.isPrivate).length})`
                      : `Private (${remoteRepos.filter((r) => r.isPrivate).length})`}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setRemoteRepos([])}
                className="vl-btn"
                style={{ padding: "5px 10px", fontSize: "0.8rem" }}
              >
                Close
              </button>
            </div>
          </div>

          <div className="vl-repo-picker-list">
            {filteredRepos.length === 0 ? (
              <div className="vl-repo-picker-item vl-muted">
                No repositories match &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              filteredRepos.map((r) => {
                const itemKey = `${r.provider}:${r.id}`;
                const connectedMatch = findConnectedMatch(r);
                const isRemoving = removingKey === itemKey;
                return (
                  <div key={itemKey} className="vl-repo-picker-item">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="vl-row" style={{ justifyContent: "flex-start", gap: "8px" }}>
                        <strong style={{ fontSize: "0.95rem" }}>
                          {r.ownerName}/<span style={{ color: "var(--accent)" }}>{r.name}</span>
                        </strong>
                        <span
                          className={`vl-badge ${
                            r.isPrivate ? "vl-badge-partial" : "vl-badge-passed"
                          }`}
                        >
                          {r.isPrivate ? "Private" : "Public"}
                        </span>
                        <span className="vl-badge">{r.provider}</span>
                        {connectedMatch && (
                          <span className="vl-badge vl-badge-active">Connected</span>
                        )}
                      </div>
                      {r.description && (
                        <p className="vl-repo-picker-desc">{r.description}</p>
                      )}
                      <div className="vl-repo-picker-meta">
                        <span>
                          Default branch: <code>{r.defaultBranch}</code>
                        </span>
                      </div>
                    </div>
                    <div className="vl-row" style={{ gap: "8px" }}>
                      {connectedMatch ? (
                        <Link
                          href={`/repositories/${connectedMatch.id}`}
                          className="vl-btn"
                        >
                          <span>Open</span>
                          <ArrowRightIcon size={14} />
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled={submitting || isRemoving}
                          className="vl-btn vl-btn-primary"
                          onClick={() =>
                            saveAndOpenRepository({
                              provider: r.provider,
                              ownerName: r.ownerName,
                              repositoryName: r.name,
                              fullPath: r.fullPath,
                              defaultBranch: r.defaultBranch,
                              description: r.description,
                              externalRepositoryId: r.id,
                              webUrl: r.webUrl || undefined,
                              isPrivate: r.isPrivate,
                            })
                          }
                        >
                          <PlusIcon size={14} />
                          <span>{submitting ? "Connecting..." : "Connect"}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={submitting || isRemoving}
                        className="vl-btn vl-btn-danger"
                        title={
                          connectedMatch
                            ? "Remove repository from workspace"
                            : "Remove from loaded list"
                        }
                        onClick={() => handleRemoveFromPicker(r, connectedMatch)}
                      >
                        <TrashIcon size={14} />
                        <span>{isRemoving ? "Removing..." : "Remove"}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleAddRepository} className="vl-grid">
        <label className="vl-label">
          Provider
          <select
            className="vl-select"
            value={provider}
            onChange={(e) => setProvider(e.target.value as "github" | "gitlab")}
          >
            <option value="github">GitHub</option>
            <option value="gitlab">GitLab</option>
          </select>
        </label>
        <label className="vl-label">
          Owner / Namespace (e.g. group/subgroup)
          <input
            className="vl-input"
            required
            placeholder={provider === "gitlab" ? "my-group/sub" : "octocat"}
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
          />
        </label>
        <label className="vl-label">
          Repository Name
          <input
            className="vl-input"
            required
            placeholder="hello-world"
            value={repositoryName}
            onChange={(e) => setRepositoryName(e.target.value)}
          />
        </label>
        <label className="vl-label">
          Default Branch
          <input
            className="vl-input"
            value={defaultBranch}
            onChange={(e) => setDefaultBranch(e.target.value)}
          />
        </label>
        <label className="vl-label">
          Description (optional)
          <input
            className="vl-input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <button
            type="submit"
            disabled={submitting}
            className="vl-btn vl-btn-primary"
          >
            {submitting ? "Connecting..." : "Save & Open Repository"}
          </button>
        </div>
      </form>
    </div>
  );
}
