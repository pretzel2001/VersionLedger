"use client";

import { useState } from "react";

export interface SnapshotCompareOption {
  id: string;
  repositoryId: string;
  repositoryName: string;
  ownerName: string;
  snapshotNumber: number;
  versionLabel: string | null;
  commitSha: string;
  publishedAt: string;
}

export function VersionComparison({
  snapshots,
}: {
  snapshots: SnapshotCompareOption[];
}) {
  const [leftId, setLeftId] = useState(snapshots[1]?.id ?? snapshots[0]?.id ?? "");
  const [rightId, setRightId] = useState(snapshots[0]?.id ?? "");
  const [leftMd, setLeftMd] = useState<string | null>(null);
  const [rightMd, setRightMd] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleCompare() {
    if (!leftId || !rightId) return;
    setLoading(true);
    try {
      const [lRes, rRes] = await Promise.all([
        fetch(`/api/documentation/${leftId}`).then((r) => r.json()),
        fetch(`/api/documentation/${rightId}`).then((r) => r.json()),
      ]);
      setLeftMd(lRes.snapshot?.contentMarkdown ?? "");
      setRightMd(rRes.snapshot?.contentMarkdown ?? "");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="vl-card vl-stack">
      <h2 className="vl-h2">Compare Two Snapshots</h2>
      <div className="vl-row">
        <select
          className="vl-select"
          style={{ maxWidth: "360px" }}
          value={leftId}
          onChange={(e) => setLeftId(e.target.value)}
        >
          {snapshots.map((s) => (
            <option key={s.id} value={s.id}>
              {s.ownerName}/{s.repositoryName} — {s.versionLabel ?? `v${s.snapshotNumber}`} ({s.commitSha.slice(0, 8)})
            </option>
          ))}
        </select>
        <select
          className="vl-select"
          style={{ maxWidth: "360px" }}
          value={rightId}
          onChange={(e) => setRightId(e.target.value)}
        >
          {snapshots.map((s) => (
            <option key={s.id} value={s.id}>
              {s.ownerName}/{s.repositoryName} — {s.versionLabel ?? `v${s.snapshotNumber}`} ({s.commitSha.slice(0, 8)})
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleCompare}
          disabled={loading || snapshots.length === 0}
          className="vl-btn vl-btn-primary"
        >
          {loading ? "Loading..." : "Compare Markdown"}
        </button>
      </div>

      {leftMd !== null && rightMd !== null && (
        <div className="vl-grid-2">
          <pre className="vl-card" style={{ overflowX: "auto", fontSize: "0.8rem" }}>
            {leftMd}
          </pre>
          <pre className="vl-card" style={{ overflowX: "auto", fontSize: "0.8rem" }}>
            {rightMd}
          </pre>
        </div>
      )}
    </div>
  );
}
