"use client";

import { useEffect, useState } from "react";
import { StatusBadge } from "../shared/StatusBadge";
import { ToastMessage } from "../shared/ToastMessage";

export interface OAuthAccountRow {
  id: string;
  accountLabel: string | null;
  baseUrl?: string | null;
  status: string;
  updatedAt: string;
}

export function OAuthProviderIntegration({
  providerKey,
  providerLabel,
  connectHref,
  missingEnvHint,
  errorMessages,
  integrations,
  oauthConfigured,
  encryptionKeyConfigured,
  showInstanceColumn = false,
}: {
  providerKey: "github" | "gitlab";
  providerLabel: string;
  connectHref: string;
  missingEnvHint: string;
  errorMessages: Record<string, string>;
  integrations: OAuthAccountRow[];
  oauthConfigured: boolean;
  encryptionKeyConfigured: boolean;
  showInstanceColumn?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("error");
    const missing = params.get("missing");
    let matchedQuery = false;

    if (err && errorMessages[err]) {
      setError(
        missing
          ? `${errorMessages[err]} (Missing/empty: ${missing})`
          : errorMessages[err]
      );
      matchedQuery = true;
    }
    if (params.get("connected") === providerKey) {
      setSuccess(
        `${providerLabel} OAuth connected and token encrypted in PostgreSQL.`
      );
      matchedQuery = true;
    }

    if (matchedQuery) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [errorMessages, providerKey, providerLabel]);

  const hasActive = integrations.some((i) => i.status === "active");

  return (
    <div className="vl-card vl-stack">
      <div className="vl-row">
        <div>
          <h2 className="vl-h2">{providerLabel} Integration</h2>
          <div className="vl-row" style={{ gap: "8px", marginTop: "4px" }}>
            <span
              className={`vl-badge ${oauthConfigured ? "vl-badge-passed" : "vl-badge-partial"}`}
            >
              {oauthConfigured
                ? "OAuth Env: Ready"
                : `OAuth Env: ${missingEnvHint}`}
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
        {!hasActive &&
          (oauthConfigured ? (
            <a href={connectHref} className="vl-btn vl-btn-primary">
              {integrations.length > 0
                ? `Reconnect via ${providerLabel} OAuth`
                : `Connect via ${providerLabel} OAuth`}
            </a>
          ) : (
            <span className="vl-muted" style={{ fontSize: "0.8rem" }}>
              {missingEnvHint}
            </span>
          ))}
      </div>

      {error && <div className="vl-alert-error">{error}</div>}
      <ToastMessage
        message={success}
        variant="success"
        onDismiss={() => setSuccess(null)}
      />

      {integrations.length === 0 ? (
        <p className="vl-muted" style={{ margin: 0 }}>
          No {providerLabel} account linked yet. Use {providerLabel} OAuth above to connect one.
        </p>
      ) : (
        <table className="vl-table">
          <thead>
            <tr>
              <th>Account</th>
              {showInstanceColumn && <th>Instance</th>}
              <th>Status</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {integrations.map((i) => (
              <tr key={i.id}>
                <td>{i.accountLabel ?? providerLabel}</td>
                {showInstanceColumn && (
                  <td className="vl-muted">{i.baseUrl ?? "https://gitlab.com"}</td>
                )}
                <td>
                  <StatusBadge status={i.status} />
                </td>
                <td className="vl-muted">
                  {new Date(i.updatedAt).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
