"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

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

export function RepositorySelector() {
  const router = useRouter();
  const [provider, setProvider] = useState<"github" | "gitlab">("github");
  const [ownerName, setOwnerName] = useState("");
  const [repositoryName, setRepositoryName] = useState("");
  const [defaultBranch, setDefaultBranch] = useState("main");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remoteRepos, setRemoteRepos] = useState<RemoteRepoItem[]>([]);
  const [remoteMessage, setRemoteMessage] = useState<string | null>(null);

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
    setRemoteMessage(null);
    setError(null);
    const endpoint =
      targetProvider === "gitlab"
        ? "/api/gitlab/repositories"
        : "/api/github/repositories";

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
      setRemoteMessage(data.error ?? `Failed to load ${targetProvider} repositories`);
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
            onClick={() => loadProviderRepos("github")}
            className="vl-btn"
          >
            Load from GitHub Token
          </button>
          <button
            type="button"
            onClick={() => loadProviderRepos("gitlab")}
            className="vl-btn"
          >
            Load from GitLab Token
          </button>
        </div>
      </div>

      {error && <div className="vl-alert-error">{error}</div>}
      {remoteMessage && <div className="vl-muted">{remoteMessage}</div>}

      {remoteRepos.length > 0 && (
        <div className="vl-stack">
          <div className="vl-muted">
            Click any repository below to connect and open its analysis page:
          </div>
          <div className="vl-row" style={{ justifyContent: "flex-start" }}>
            {remoteRepos.slice(0, 16).map((r) => (
              <button
                key={`${r.provider}:${r.id}`}
                type="button"
                disabled={submitting}
                className="vl-btn"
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
                <span className="vl-badge">{r.provider}</span> {r.fullPath}{" "}
                <span className="vl-badge">{r.isPrivate ? "private" : "public"}</span>
              </button>
            ))}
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
