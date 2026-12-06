"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  buildSplitRows,
  computeLineDiff,
  type DiffLine,
} from "@/lib/documentation/line-diff";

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

function formatSnapLabel(s: SnapshotCompareOption): string {
  return `${s.ownerName}/${s.repositoryName} · ${s.versionLabel ?? `v${s.snapshotNumber}`} (${s.commitSha.slice(0, 8)})`;
}

export function VersionComparison({
  snapshots,
}: {
  snapshots: SnapshotCompareOption[];
}) {
  const router = useRouter();
  const [baseId, setBaseId] = useState(
    snapshots[1]?.id ?? snapshots[0]?.id ?? ""
  );
  const [headId, setHeadId] = useState(snapshots[0]?.id ?? "");
  const [baseMd, setBaseMd] = useState<string | null>(null);
  const [headMd, setHeadMd] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"unified" | "split">("unified");
  const [contextMode, setContextMode] = useState<"hunks" | "full">("hunks");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const baseSnap = snapshots.find((s) => s.id === baseId) ?? null;
  const headSnap = snapshots.find((s) => s.id === headId) ?? null;

  async function loadDiff(targetBaseId: string, targetHeadId: string) {
    if (!targetBaseId || !targetHeadId) return;
    setLoading(true);
    setError(null);
    try {
      const [bRes, hRes] = await Promise.all([
        fetch(`/api/documentation/${targetBaseId}`, { cache: "no-store" }).then(
          (r) => r.json()
        ),
        fetch(`/api/documentation/${targetHeadId}`, { cache: "no-store" }).then(
          (r) => r.json()
        ),
      ]);
      if (bRes.error || hRes.error) {
        setError(bRes.error ?? hRes.error ?? "Failed to load snapshots");
        return;
      }
      setBaseMd(bRes.snapshot?.contentMarkdown ?? "");
      setHeadMd(hRes.snapshot?.contentMarkdown ?? "");
    } catch {
      setError("Network error loading snapshots for comparison");
    } finally {
      setLoading(false);
    }
  }

  function handleSwap() {
    const nextBase = headId;
    const nextHead = baseId;
    setBaseId(nextBase);
    setHeadId(nextHead);
    setBaseMd(null);
    setHeadMd(null);
    setError(null);
  }

  async function handleRefreshDiff() {
    router.refresh();
    if (baseMd !== null || headMd !== null) {
      await loadDiff(baseId, headId);
    }
  }

  const diff = useMemo(() => {
    if (baseMd === null || headMd === null) return null;
    return computeLineDiff(baseMd, headMd, 3);
  }, [baseMd, headMd]);

  const splitBlocks = useMemo(() => {
    if (!diff) return [];
    if (contextMode === "full") {
      return [{ header: null as string | null, rows: buildSplitRows(diff.lines) }];
    }
    return diff.hunks.map((h) => ({
      header: h.header,
      rows: buildSplitRows(h.lines),
    }));
  }, [diff, contextMode]);

  const unifiedBlocks = useMemo(() => {
    if (!diff) return [];
    if (contextMode === "full") {
      return [{ header: null as string | null, lines: diff.lines }];
    }
    return diff.hunks;
  }, [diff, contextMode]);

  function rowClass(line: DiffLine | null): string {
    if (!line) return "vl-diff-cell-empty";
    if (line.type === "add") return "vl-diff-row-add";
    if (line.type === "del") return "vl-diff-row-del";
    return "";
  }

  function sigil(line: DiffLine | null): string {
    if (!line) return "";
    if (line.type === "add") return "+";
    if (line.type === "del") return "-";
    return " ";
  }

  return (
    <div className="vl-card vl-stack">
      <div className="vl-row">
        <div>
          <h2 className="vl-h2">Compare Snapshots (git diff)</h2>
          <p className="vl-muted" style={{ margin: 0 }}>
            Inspect line-by-line additions, deletions, and hunks between two published versions.
          </p>
        </div>
        <div className="vl-row" style={{ gap: "6px" }}>
          <button
            type="button"
            onClick={() => setViewMode("unified")}
            className={`vl-btn ${viewMode === "unified" ? "vl-btn-primary" : ""}`}
            style={{ padding: "5px 10px", fontSize: "0.8rem" }}
          >
            Unified
          </button>
          <button
            type="button"
            onClick={() => setViewMode("split")}
            className={`vl-btn ${viewMode === "split" ? "vl-btn-primary" : ""}`}
            style={{ padding: "5px 10px", fontSize: "0.8rem" }}
          >
            Split
          </button>
          <button
            type="button"
            onClick={() =>
              setContextMode((m) => (m === "hunks" ? "full" : "hunks"))
            }
            className="vl-btn"
            style={{ padding: "5px 10px", fontSize: "0.8rem" }}
          >
            {contextMode === "hunks" ? "Show Full File" : "Changes Only"}
          </button>
        </div>
      </div>

      <div className="vl-row" style={{ gap: "8px" }}>
        <label className="vl-label" style={{ flex: 1, minWidth: "240px" }}>
          Base (--- a)
          <select
            className="vl-select"
            value={baseId}
            onChange={(e) => {
              setBaseId(e.target.value);
              setBaseMd(null);
              setHeadMd(null);
              setError(null);
            }}
          >
            {snapshots.map((s) => (
              <option key={s.id} value={s.id}>
                {formatSnapLabel(s)}
              </option>
            ))}
          </select>
        </label>

        <div style={{ display: "flex", alignItems: "flex-end", paddingTop: "20px" }}>
          <button
            type="button"
            title="Swap Base and Compare"
            onClick={handleSwap}
            className="vl-btn"
          >
            ⇄
          </button>
        </div>

        <label className="vl-label" style={{ flex: 1, minWidth: "240px" }}>
          Compare (+++ b)
          <select
            className="vl-select"
            value={headId}
            onChange={(e) => {
              setHeadId(e.target.value);
              setBaseMd(null);
              setHeadMd(null);
              setError(null);
            }}
          >
            {snapshots.map((s) => (
              <option key={s.id} value={s.id}>
                {formatSnapLabel(s)}
              </option>
            ))}
          </select>
        </label>

        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: "8px",
            paddingTop: "20px",
          }}
        >
          <button
            type="button"
            onClick={() => loadDiff(baseId, headId)}
            disabled={loading || !baseId || !headId}
            className="vl-btn vl-btn-primary"
          >
            {loading ? "Comparing..." : "Compare Diff"}
          </button>
          <button
            type="button"
            onClick={handleRefreshDiff}
            disabled={loading || snapshots.length === 0}
            title="Refresh diff"
            aria-label="Refresh diff"
            className="vl-btn vl-icon-btn"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={loading ? "vl-spin" : undefined}
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
          </button>
        </div>
      </div>

      {error && <div className="vl-alert-error">{error}</div>}

      {diff && (
        <div className="vl-diff-box">
          <div className="vl-diff-header">
            <div style={{ fontFamily: "monospace", fontSize: "0.8rem" }}>
              <span style={{ color: "#fca5a5" }}>
                --- a/{baseSnap?.versionLabel ?? `v${baseSnap?.snapshotNumber ?? 1}`} (
                {baseSnap?.commitSha.slice(0, 8)})
              </span>{" "}
              <span style={{ color: "var(--muted)" }}>&rarr;</span>{" "}
              <span style={{ color: "#86efac" }}>
                +++ b/{headSnap?.versionLabel ?? `v${headSnap?.snapshotNumber ?? 1}`} (
                {headSnap?.commitSha.slice(0, 8)})
              </span>
            </div>
            <div className="vl-diff-stats">
              <span className="vl-diff-add-stat">+{diff.additions}</span>
              <span className="vl-diff-del-stat">-{diff.deletions}</span>
              <span className="vl-muted" style={{ fontWeight: 400 }}>
                ({diff.unchanged} unchanged)
              </span>
            </div>
          </div>

          {diff.additions === 0 && diff.deletions === 0 && contextMode === "hunks" ? (
            <div style={{ padding: "16px", fontSize: "0.875rem" }} className="vl-muted">
              No differences — both snapshots have identical Markdown content.
            </div>
          ) : viewMode === "unified" ? (
            <div style={{ overflowX: "auto" }}>
              <table className="vl-diff-table">
                <colgroup>
                  <col style={{ width: "52px" }} />
                  <col style={{ width: "52px" }} />
                  <col style={{ width: "26px" }} />
                  <col />
                </colgroup>
                <tbody>
                  {unifiedBlocks.map((block, bIdx) => (
                    <FragmentBlock key={bIdx} header={block.header}>
                      {block.lines.map((line, lIdx) => (
                        <tr key={lIdx} className={rowClass(line)}>
                          <td className="vl-diff-ln">{line.oldLine ?? ""}</td>
                          <td className="vl-diff-ln">{line.newLine ?? ""}</td>
                          <td className="vl-diff-sigil">{sigil(line)}</td>
                          <td>{line.text || " "}</td>
                        </tr>
                      ))}
                    </FragmentBlock>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="vl-diff-table">
                <colgroup>
                  <col style={{ width: "48px" }} />
                  <col style={{ width: "24px" }} />
                  <col style={{ width: "calc(50% - 72px)" }} />
                  <col style={{ width: "48px" }} />
                  <col style={{ width: "24px" }} />
                  <col style={{ width: "calc(50% - 72px)" }} />
                </colgroup>
                <tbody>
                  {splitBlocks.map((block, bIdx) => (
                    <FragmentBlock key={bIdx} header={block.header} colSpan={6}>
                      {block.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          <td className={`vl-diff-ln ${rowClass(row.left)}`}>
                            {row.left?.oldLine ?? ""}
                          </td>
                          <td className={`vl-diff-sigil ${rowClass(row.left)}`}>
                            {sigil(row.left)}
                          </td>
                          <td className={rowClass(row.left)}>
                            {row.left ? row.left.text || " " : ""}
                          </td>
                          <td
                            className={`vl-diff-ln vl-diff-split-sep ${rowClass(
                              row.right
                            )}`}
                          >
                            {row.right?.newLine ?? ""}
                          </td>
                          <td className={`vl-diff-sigil ${rowClass(row.right)}`}>
                            {sigil(row.right)}
                          </td>
                          <td className={rowClass(row.right)}>
                            {row.right ? row.right.text || " " : ""}
                          </td>
                        </tr>
                      ))}
                    </FragmentBlock>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FragmentBlock({
  header,
  colSpan = 4,
  children,
}: {
  header: string | null;
  colSpan?: number;
  children: React.ReactNode;
}) {
  return (
    <>
      {header && (
        <tr className="vl-diff-row-hunk">
          <td colSpan={colSpan} style={{ padding: "4px 10px" }}>
            {header}
          </td>
        </tr>
      )}
      {children}
    </>
  );
}
