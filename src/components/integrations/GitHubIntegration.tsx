"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StatusBadge } from "../shared/StatusBadge";

const INTEGRATION_ERRORS: Record<string, string> = {
  github_oauth_not_configured:
    "AUTH_GITHUB_ID / AUTH_GITHUB_SECRET are not set in .env.local. Add them and restart the dev server, or use a Personal Access Token below.",
  missing_encryption_key:
    "SECRET_ENCRYPTION_KEY is missing in .env.local. Set a strong secret key and restart the dev server before saving tokens.",
  github_oauth_failed:
    "GitHub OAuth connection failed. Verify your OAuth App callback URL is http://localhost:3000/api/github/callback.",
};

export function GitHubIntegration({
  integrations,
  oauthConfigured,
  encryptionKeyConfigured,
}: {
  integrations: Array<{
    id: string;
    accountLabel: string | null;
    status: string;
    updatedAt: string;
  }>;
  oauthConfigured: boolean;
  encryptionKeyConfigured: boolean;
}) {
  const router = useRouter();
  const [accountLabel, setAccountLabel] = useState("");
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("error");
    const missing = params.get("missing");
    if (err && INTEGRATION_ERRORS[err]) {
      setError(
        missing
          ? `${INTEGRATION_ERRORS[err]} (Missing/empty: ${missing})`
          : INTEGRATION_ERRORS[err]
      );
    }
    if (params.get("connected") === "github") {
      setSuccess("GitHub OAuth connected and token encrypted in PostgreSQL.");
    }
  }, []);

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/github/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountLabel: accountLabel.trim() || undefined,
          token: token.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to connect GitHub");
        return;
      }
      setToken("");
      setSuccess("GitHub integration saved (token encrypted at rest).");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="vl-card vl-stack">
      <div className="vl-row">
        <div>
          <h2 className="vl-h2">GitHub Integration</h2>
          <div className="vl-row" style={{ gap: "8px", marginTop: "4px" }}>
            <span
              className={`vl-badge ${oauthConfigured ? "vl-badge-passed" : "vl-badge-partial"}`}
            >
              {oauthConfigured
                ? "OAuth Env: Ready"
                : "OAuth Env: Missing AUTH_GITHUB_ID / SECRET"}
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
          <a href="/api/github/connect" className="vl-btn vl-btn-primary">
            Connect via GitHub OAuth
          </a>
        ) : (
          <span className="vl-muted" style={{ fontSize: "0.8rem" }}>
            Set AUTH_GITHUB_ID & AUTH_GITHUB_SECRET in .env.local to enable OAuth
          </span>
        )}
      </div>

      {error && <div className="vl-alert-error">{error}</div>}
      {success && <div className="vl-alert-success">{success}</div>}

      <form onSubmit={handleConnect} className="vl-grid">
        <label className="vl-label">
          Account Label
          <input
            className="vl-input"
            placeholder="my-github-account"
            value={accountLabel}
            onChange={(e) => setAccountLabel(e.target.value)}
          />
        </label>
        <label className="vl-label">
          Personal Access Token (needed for private repos; encrypted via SECRET_ENCRYPTION_KEY)
          <input
            className="vl-input"
            type="password"
            placeholder="ghp_... or github_pat_..."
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
            {saving ? "Saving..." : "Save GitHub Connection"}
          </button>
        </div>
      </form>

      {integrations.length > 0 && (
        <table className="vl-table">
          <thead>
            <tr>
              <th>Account</th>
              <th>Status</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {integrations.map((i) => (
              <tr key={i.id}>
                <td>{i.accountLabel ?? "GitHub"}</td>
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
