"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SendIcon } from "../shared/Icons";
import { StatusBadge } from "../shared/StatusBadge";
import { ToastMessage } from "../shared/ToastMessage";

export function TeamsNotificationSender({
  snapshotId,
  mappings,
  deliveries,
}: {
  snapshotId: string;
  mappings: Array<{
    id: string;
    teamName: string | null;
    channelName: string | null;
    teamId: string;
    channelId: string;
    isEnabled: boolean;
  }>;
  deliveries: Array<{
    id: string;
    status: string;
    providerMessageId: string | null;
    errorMessage: string | null;
    createdAt: Date | string;
  }>;
}) {
  const router = useRouter();
  const enabledMappings = mappings.filter((m) => m.isEnabled);
  const [selectedMappingId, setSelectedMappingId] = useState(
    enabledMappings[0]?.id ?? ""
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSend() {
    if (!selectedMappingId) return;
    setSending(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/teams/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          snapshotId,
          channelMappingId: selectedMappingId,
          approved: true,
        }),
      });
      const data = (await res.json()) as { error?: string; errors?: string[] };
      if (!res.ok) {
        setError(data.error ?? data.errors?.[0] ?? "Notification send failed");
        return;
      }
      setSuccess("Teams notification sent.");
      router.refresh();
    } catch {
      setError("Network error sending Teams notification");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="vl-card vl-stack">
      <h2 className="vl-h2">Microsoft Teams Notification</h2>
      {error && <div className="vl-alert-error">{error}</div>}
      <ToastMessage
        message={success}
        variant="success"
        onDismiss={() => setSuccess(null)}
      />

      {enabledMappings.length === 0 ? (
        <p className="vl-muted">
          No Teams channel mapping configured for this repository. Configure one in Settings &rarr; Integrations.
        </p>
      ) : (
        <div className="vl-row">
          <select
            className="vl-select"
            style={{ maxWidth: "360px" }}
            value={selectedMappingId}
            onChange={(e) => setSelectedMappingId(e.target.value)}
          >
            {enabledMappings.map((m) => (
              <option key={m.id} value={m.id}>
                {m.teamName ?? m.teamId} / #{m.channelName ?? m.channelId}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={sending}
            onClick={handleSend}
            className="vl-btn vl-btn-primary"
          >
            <SendIcon size={14} />
            <span>{sending ? "Sending..." : "Approve & Send to Teams"}</span>
          </button>
        </div>
      )}

      {deliveries.length > 0 && (
        <table className="vl-table">
          <thead>
            <tr>
              <th>Status</th>
              <th>Provider ID</th>
              <th>Message</th>
              <th>Timestamp</th>
            </tr>
          </thead>
          <tbody>
            {deliveries.map((d) => (
              <tr key={d.id}>
                <td>
                  <StatusBadge status={d.status} />
                </td>
                <td>
                  <code>{d.providerMessageId ?? "—"}</code>
                </td>
                <td className="vl-muted">{d.errorMessage ?? "Delivered"}</td>
                <td className="vl-muted">
                  {new Date(d.createdAt).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
