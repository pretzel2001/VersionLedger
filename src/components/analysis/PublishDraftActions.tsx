"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircleIcon, RefreshIcon } from "../shared/Icons";
import { ToastMessage } from "../shared/ToastMessage";

export function PublishDraftActions({
  analysisRunId,
  draftId,
  hasFailedChecks,
  alreadyCompleted,
}: {
  analysisRunId: string;
  draftId: string | null;
  hasFailedChecks: boolean;
  alreadyCompleted: boolean;
}) {
  const router = useRouter();
  const [versionLabel, setVersionLabel] = useState("");
  const [allowFailedChecks, setAllowFailedChecks] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleRerunVerification() {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/verification/${analysisRunId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftId: draftId ?? undefined }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Verification re-run failed");
        return;
      }
      setSuccess("Verification checks re-run.");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handlePublish() {
    if (!draftId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/documentation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysisRunId,
          draftId,
          versionLabel: versionLabel.trim() || undefined,
          allowFailedChecks,
        }),
      });
      const data = (await res.json()) as {
        snapshot?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.snapshot?.id) {
        setError(data.error ?? "Failed to publish snapshot");
        return;
      }
      router.push(`/documentation/${data.snapshot.id}`);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="vl-card vl-stack">
      <div className="vl-row">
        <div>
          <h2 className="vl-h2">Review & Publication Gate</h2>
          <p className="vl-muted" style={{ margin: 0 }}>
            Human approval is required before saving an immutable documentation snapshot.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRerunVerification}
          disabled={loading || !draftId}
          className="vl-btn"
        >
          <RefreshIcon size={14} className={loading ? "vl-spin" : undefined} />
          <span>Re-run Verification</span>
        </button>
      </div>

      <ToastMessage
        message={error}
        variant="error"
        onDismiss={() => setError(null)}
      />
      <ToastMessage
        message={success}
        variant="success"
        onDismiss={() => setSuccess(null)}
      />

      {draftId && !alreadyCompleted && (
        <div className="vl-row">
          <input
            className="vl-input"
            style={{ maxWidth: "240px" }}
            placeholder="Version label (e.g. v1.0.0)"
            value={versionLabel}
            onChange={(e) => setVersionLabel(e.target.value)}
          />
          {hasFailedChecks && (
            <label className="vl-row" style={{ gap: "6px" }}>
              <input
                type="checkbox"
                checked={allowFailedChecks}
                onChange={(e) => setAllowFailedChecks(e.target.checked)}
              />
              <span className="vl-muted">Approve despite failed checks</span>
            </label>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={handlePublish}
            className="vl-btn vl-btn-primary"
          >
            <CheckCircleIcon size={14} />
            <span>{loading ? "Publishing..." : "Approve & Publish Snapshot"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
