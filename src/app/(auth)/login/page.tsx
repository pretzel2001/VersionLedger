"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  github_oauth_not_configured:
    "GitHub OAuth is not configured yet. Add AUTH_GITHUB_ID, AUTH_GITHUB_SECRET, and SECRET_ENCRYPTION_KEY to .env.local and restart the server.",
  gitlab_oauth_not_configured:
    "GitLab OAuth is not configured yet. Add AUTH_GITLAB_ID, AUTH_GITLAB_SECRET, and SECRET_ENCRYPTION_KEY to .env.local and restart the server.",
  missing_encryption_key:
    "SECRET_ENCRYPTION_KEY is missing in .env.local. Set it before signing in with OAuth so your access token can be encrypted at rest.",
  github_oauth_failed:
    "GitHub OAuth sign-in failed or was cancelled. Check your GitHub OAuth App callback URL (http://localhost:3000/api/github/callback) and try again.",
  gitlab_oauth_failed:
    "GitLab OAuth sign-in failed or was cancelled. Check your GitLab Application redirect URI (http://localhost:3000/api/gitlab/callback) and try again.",
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("dev@versionledger.local");
  const [displayName, setDisplayName] = useState("Local Developer");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<{
    ok: boolean;
    database?: string;
    tableCount?: number;
    error?: string;
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthErr = params.get("error");
    const missing = params.get("missing");
    if (oauthErr && OAUTH_ERROR_MESSAGES[oauthErr]) {
      setError(
        missing
          ? `${OAUTH_ERROR_MESSAGES[oauthErr]} (Missing/empty: ${missing})`
          : OAUTH_ERROR_MESSAGES[oauthErr]
      );
    }

    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => setDbStatus(data))
      .catch(() => setDbStatus({ ok: false, error: "Could not reach /api/health" }));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, displayName }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "24px",
      }}
    >
      <div className="vl-card vl-stack" style={{ width: "100%", maxWidth: "460px" }}>
        <div>
          <h1 className="vl-h1">VersionLedger</h1>
          <p className="vl-muted" style={{ marginTop: "4px" }}>
            Commit-pinned technical documentation intelligence
          </p>
        </div>

        <div
          className="vl-row"
          style={{
            padding: "8px 12px",
            background: "var(--bg)",
            borderRadius: "8px",
            border: "1px solid var(--border)",
          }}
        >
          <span className="vl-muted">PostgreSQL (Drizzle ORM)</span>
          {dbStatus === null ? (
            <span className="vl-badge">Checking...</span>
          ) : dbStatus.ok ? (
            <span className="vl-badge vl-badge-passed">
              Connected: {dbStatus.database} ({dbStatus.tableCount} tables)
            </span>
          ) : (
            <span className="vl-badge vl-badge-failed">Disconnected</span>
          )}
        </div>

        {error && <div className="vl-alert-error">{error}</div>}

        <div className="vl-stack">
          <a href="/api/auth/github" className="vl-btn vl-btn-primary">
            Continue with GitHub (OAuth)
          </a>
          <a href="/api/auth/gitlab" className="vl-btn">
            Continue with GitLab (OAuth)
          </a>
          <div className="vl-muted" style={{ fontSize: "0.78rem" }}>
            Signs you in and automatically links your encrypted repository access token.
          </div>
        </div>

        <hr style={{ border: 0, borderTop: "1px solid var(--border)", width: "100%" }} />

        <form onSubmit={handleSubmit} className="vl-stack">
          <div className="vl-muted" style={{ fontWeight: 600 }}>
            Local Development Fallback
          </div>
          <label className="vl-label">
            Workspace Email
            <input
              className="vl-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="vl-label">
            Display Name
            <input
              className="vl-input"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </label>
          <button type="submit" disabled={loading} className="vl-btn">
            {loading ? "Signing in..." : "Sign In with Email (Dev)"}
          </button>
        </form>
      </div>
    </main>
  );
}
