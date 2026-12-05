"use client";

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
  const [error, setError] = useState<string | null>(null);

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
  }, []);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "24px",
      }}
    >
      <div className="vl-card vl-stack" style={{ width: "100%", maxWidth: "420px" }}>
        <h1 className="vl-h1">Sign in</h1>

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
      </div>
    </main>
  );
}
