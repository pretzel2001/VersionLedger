"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { StatusBadge } from "../shared/StatusBadge";
import { ToastMessage } from "../shared/ToastMessage";

export function TeamsIntegration({
  repositories,
  integrations,
  mappings,
}: {
  repositories: Array<{ id: string; ownerName: string; repositoryName: string }>;
  integrations: Array<{ id: string; accountLabel: string | null; status: string }>;
  mappings: Array<{
    id: string;
    repositoryId: string;
    teamName: string | null;
    channelName: string | null;
    teamId: string;
    channelId: string;
    isEnabled: boolean;
  }>;
}) {
  const router = useRouter();
  const [accessToken, setAccessToken] = useState("");
  const [accountLabel, setAccountLabel] = useState("Microsoft Teams");
  const [repositoryId, setRepositoryId] = useState(repositories[0]?.id ?? "");
  const [teamId, setTeamId] = useState("");
  const [teamName, setTeamName] = useState("");
  const [channelId, setChannelId] = useState("");
  const [channelName, setChannelName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleConnectToken(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const res = await fetch("/api/teams/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountLabel, accessToken }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Failed to save Microsoft token");
      return;
    }
    setAccessToken("");
    setSuccess("Microsoft Teams delegated integration saved.");
    router.refresh();
  }

  async function handleSaveMapping(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const res = await fetch("/api/teams/connect", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        repositoryId,
        teamId,
        teamName: teamName || undefined,
        channelId,
        channelName: channelName || undefined,
        isEnabled: true,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error ?? "Failed to save channel mapping");
      return;
    }
    setSuccess("Teams channel mapping saved.");
    router.refresh();
  }

  return (
    <div className="vl-card vl-stack">
      <h2 className="vl-h2">Microsoft Teams Integration</h2>
      {error && <div className="vl-alert-error">{error}</div>}
      <ToastMessage
        message={success}
        variant="success"
        onDismiss={() => setSuccess(null)}
      />

      <form onSubmit={handleConnectToken} className="vl-grid">
        <label className="vl-label">
          Account Label
          <input
            className="vl-input"
            value={accountLabel}
            onChange={(e) => setAccountLabel(e.target.value)}
          />
        </label>
        <label className="vl-label">
          Delegated Graph Access Token
          <input
            className="vl-input"
            type="password"
            required
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
          />
        </label>
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <button type="submit" className="vl-btn vl-btn-primary">
            Save Microsoft Token
          </button>
        </div>
      </form>

      {integrations.length > 0 && repositories.length > 0 && (
        <form onSubmit={handleSaveMapping} className="vl-grid">
          <label className="vl-label">
            Repository
            <select
              className="vl-select"
              value={repositoryId}
              onChange={(e) => setRepositoryId(e.target.value)}
            >
              {repositories.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.ownerName}/{r.repositoryName}
                </option>
              ))}
            </select>
          </label>
          <label className="vl-label">
            Team ID
            <input
              className="vl-input"
              required
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
            />
          </label>
          <label className="vl-label">
            Team Name
            <input
              className="vl-input"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
            />
          </label>
          <label className="vl-label">
            Channel ID
            <input
              className="vl-input"
              required
              value={channelId}
              onChange={(e) => setChannelId(e.target.value)}
            />
          </label>
          <label className="vl-label">
            Channel Name
            <input
              className="vl-input"
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
            />
          </label>
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <button type="submit" className="vl-btn">
              Map Channel
            </button>
          </div>
        </form>
      )}

      {mappings.length > 0 && (
        <table className="vl-table">
          <thead>
            <tr>
              <th>Team</th>
              <th>Channel</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {mappings.map((m) => (
              <tr key={m.id}>
                <td>{m.teamName ?? m.teamId}</td>
                <td>#{m.channelName ?? m.channelId}</td>
                <td>
                  <StatusBadge status={m.isEnabled ? "active" : "revoked"} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
