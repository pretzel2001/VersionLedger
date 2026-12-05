"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StatusBadge } from "../shared/StatusBadge";

const GITLAB_ERRORS: Record<string, string> = {
  gitlab_oauth_not_configured:
    "AUTH_GITLAB_ID / AUTH_GITLAB_SECRET are not set in .env.local. Add them and restart the dev server, or use a GitLab Personal Access Token below.",
  missing_encryption_key:
    "SECRET_ENCRYPTION_KEY is missing in .env.local. Set it before saving tokens.",
  gitlab_oauth_failed:
    "GitLab OAuth connection failed. Verify your GitLab Application redirect URI is http://localhost:3000/api/gitlab/callback.",
};

export function GitLabIntegration({
  integrations,
  oauthConfigured,
  encryptionKeyConfigured,
}: {
  integrations: Array<{
    id: string;
    accountLabel: string | null;
    baseUrl: string | null;
    status: string;
    updatedAt: string;
  }>;
  oauthConfigured: boolean;
  encryptionKeyConfigured: boolean;
}) {
  const router = useRouter();
  const [baseUrl, setBaseUrl] = useState("https://gitlab.com");
  const [accountLabel, setAccountLabel] = useState("");
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("error");
    if (err && GITLAB_ERRORS[err]) {
      setError(GITLAB_ERRORS[err]);
    }
    if (params.get("connected") === "gitlab") {
      setSuccess("GitLab OAuth connected and token encrypted in PostgreSQL.");
    }
  }, []);

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/gitlab/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl: baseUrl.trim() || undefined,
          accountLabel: accountLabel.trim() || undefined,
          token: token.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to connect GitLab");
        return;
      }
      setToken("");
      setSuccess("GitLab integration saved (token encrypted at rest).");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="vl-card vl-stack">
      <div className="vl-row">
        <div>
          <h2 className="vl-h2">GitLab Integration</h2>
          <div className="vl-row" style={{ gap: "8px", marginTop: "4px" }}>
            <span
              className={`vl-badge ${oauthConfigured ? "vl-badge-passed" : "vl-badge-partial"}`}
            >
              {oauthConfigured
                ? "OAuth Env: Ready"
                : "OAuth Env: Missing AUTH_GITLAB_ID / SECRET"}
            </span>
            <span
              className={`vl-badge ${encryptionKeyConfigured ? "vl-badge-passed" : "vl-badge-failed"}`}
            >
              {encryptionKeyConfigured
                ? "Encryption Key: Ready"
                : "Encryption Key: Missing SECRET_ENCRYPTION_KEY"}
            </span>
          </div>
        </div>
        {oauthConfigured ? (
          <a href="/api/gitlab/connect" className="vl-btn vl-btn-primary">
            Connect via GitLab OAuth
          </a>
        ) : (
          <span className="vl-muted" style={{ fontSize: "0.8rem" }}>
            Set AUTH_GITLAB_ID & AUTH_GITLAB_SECRET in .env.local to enable OAuth
          </span>
        )}
      </div>

      {error && <div className="vl-alert-error">{error}</div>}
      {success && <div className="vl-alert-success">{success}</div>}

      <form onSubmit={handleConnect} className="vl-grid">
        <label className="vl-label">
          GitLab Instance URL
          <input
            className="vl-input"
            placeholder="https://gitlab.com"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
          />
        </label>
        <label className="vl-label">
          Account Label
          <input
            className="vl-input"
            placeholder="my-gitlab-account"
            value={accountLabel}
            onChange={(e) => setAccountLabel(e.target.value)}
          />
        </label>
        <label className="vl-label">
          Personal Access Token (read_api + read_repository)
          <input
            className="vl-input"
            type="password"
            placeholder="glpat-..."
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        </label>
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <button
            type="submit"
            disabled={saving}
            className="vl-btn vl-btn-primary"
          >
            {saving ? "Saving..." : "Save GitLab Connection"}
          </button>
        </div>
      </form>

      {integrations.length > 0 && (
        <table className="vl-table">
          <thead>
            <tr>
              <th>Account</th>
              <th>Instance</th>
              <th>Status</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {integrations.map((i) => (
              <tr key={i.id}>
                <td>{i.accountLabel ?? "GitLab"}</td>
                <td className="vl-muted">{i.baseUrl ?? "https://gitlab.com"}</td>
                <td>
                  <StatusBadge status={i.status} />
                </td>
                <td className="vl-muted">{new Date(i.updatedAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
