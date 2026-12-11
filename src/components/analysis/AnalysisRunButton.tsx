"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PlayIcon, SparklesIcon } from "../shared/Icons";
import { ToastMessage } from "../shared/ToastMessage";

const SAMPLE_PACKAGE_JSON = JSON.stringify(
  {
    name: "demo-service",
    version: "1.0.0",
    scripts: { dev: "next dev", build: "next build" },
    dependencies: { next: "^15.0.0", zod: "^3.23.0", "drizzle-orm": "^0.44.7" },
  },
  null,
  2
);

const SAMPLE_SQL = `CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) NOT NULL
);`;

interface RepoRefItem {
  refName: string;
  refType: "branch" | "tag";
  sha: string;
}

interface OllamaHealth {
  reachable: boolean;
  model: string;
  modelAvailable: boolean;
}

export function AnalysisRunButton({
  repositoryId,
  defaultBranch,
}: {
  repositoryId: string;
  defaultBranch: string;
}) {
  const router = useRouter();
  const [refs, setRefs] = useState<RepoRefItem[]>([]);
  const [refsWarning, setRefsWarning] = useState<string | null>(null);
  const [hasToken, setHasToken] = useState<boolean | null>(null);
  const [ollama, setOllama] = useState<OllamaHealth | null>(null);
  const [generationMode, setGenerationMode] = useState<"deterministic" | "ai">(
    "deterministic"
  );
  const [refName, setRefName] = useState(defaultBranch);
  const [targetSha, setTargetSha] = useState("");
  const [baseSha, setBaseSha] = useState("");
  const [useSampleFixture, setUseSampleFixture] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/repositories/${repositoryId}/refs`)
      .then((res) => res.json())
      .then(
        (data: {
          refs?: RepoRefItem[];
          hasToken?: boolean;
          warning?: string;
        }) => {
          setHasToken(Boolean(data.hasToken));
          if (data.refs && data.refs.length > 0) {
            setRefs(data.refs);
            const preferred =
              data.refs.find((r) => r.refName === defaultBranch) ?? data.refs[0];
            setRefName(preferred.refName);
          }
          if (data.warning) {
            setRefsWarning(data.warning);
          }
        }
      )
      .catch(() => {
        // Keep manual branch input fallback
      });

    fetch("/api/health")
      .then((res) => res.json())
      .then((data: { ollama?: OllamaHealth | null }) => {
        if (data.ollama) setOllama(data.ollama);
      })
      .catch(() => {
        // Non-blocking
      });
  }, [repositoryId, defaultBranch]);

  async function handleRun(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const selectedRef = refs.find((r) => r.refName === refName);
      const payload: Record<string, unknown> = {
        repositoryId,
        refName: refName || undefined,
        refType: selectedRef?.refType,
        targetSha: targetSha.trim() || undefined,
        baseSha: baseSha.trim() || undefined,
        generationMode,
      };

      if (useSampleFixture) {
        payload.targetSha =
          targetSha.trim() || "1111111111111111111111111111111111111111";
        payload.localFiles = [
          { path: "package.json", content: SAMPLE_PACKAGE_JSON },
          { path: "database/schema.sql", content: SAMPLE_SQL },
          {
            path: "src/app/api/health/route.ts",
            content:
              "export async function GET() { return Response.json({ ok: true }); }",
          },
        ];
      }

      const res = await fetch("/api/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        analysis?: { run?: { id: string } };
        error?: string;
      };

      if (!res.ok || !data.analysis?.run?.id) {
        setError(data.error ?? "Analysis run failed");
        return;
      }

      router.push(`/analysis/${data.analysis.run.id}`);
      router.refresh();
    } catch {
      setError("Network error starting analysis run");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleRun} className="vl-card vl-stack">
      <div className="vl-row">
        <div>
          <h2 className="vl-h2">Run Commit-Pinned Analysis</h2>
          <p className="vl-muted" style={{ margin: 0 }}>
            Select a branch or tag — VersionLedger automatically resolves it to its exact commit SHA.
          </p>
        </div>
        <div className="vl-row" style={{ gap: "8px" }}>
          {hasToken !== null && (
            <span
              className={`vl-badge ${hasToken ? "vl-badge-passed" : "vl-badge-partial"}`}
            >
              {hasToken ? "Provider Token Active" : "Public Only (No Token)"}
            </span>
          )}
          {ollama && (
            <span
              className={`vl-badge ${
                ollama.reachable && ollama.modelAvailable
                  ? "vl-badge-passed"
                  : "vl-badge-partial"
              }`}
            >
              {ollama.reachable && ollama.modelAvailable
                ? `Ollama: ${ollama.model} Ready`
                : `Ollama: Offline`}
            </span>
          )}
        </div>
      </div>

      <ToastMessage
        message={error}
        variant="error"
        onDismiss={() => setError(null)}
      />
      {refsWarning && (
        <div className="vl-muted">
          Could not auto-list branches ({refsWarning}). You can still type a branch name or run a local fixture.
        </div>
      )}

      <div className="vl-stack" style={{ gap: "6px" }}>
        <span className="vl-muted" style={{ fontWeight: 600 }}>
          Report Generator Mode
        </span>
        <div className="vl-row" style={{ justifyContent: "flex-start", gap: "10px" }}>
          <button
            type="button"
            onClick={() => setGenerationMode("deterministic")}
            className={`vl-btn ${
              generationMode === "deterministic" ? "vl-btn-primary" : ""
            }`}
          >
            Parsed Only (Deterministic)
          </button>
          <button
            type="button"
            onClick={() => setGenerationMode("ai")}
            className={`vl-btn ${generationMode === "ai" ? "vl-btn-primary" : ""}`}
          >
            <SparklesIcon size={14} />
            <span>AI-Generated (Ollama · {ollama?.model ?? "qwen2.5:3b"})</span>
          </button>
        </div>
        <span className="vl-muted" style={{ fontSize: "0.78rem" }}>
          {generationMode === "ai"
            ? "Saves both the Parsed baseline draft (#1) and the Local Ollama AI draft (#2), falling back safely if Ollama is offline."
            : "Fast static parser + deterministic Markdown template (zero LLM). You can still generate an AI draft afterward on the run page."}
        </span>
      </div>

      <div className="vl-grid">
        {refs.length > 0 ? (
          <label className="vl-label">
            Branch or Tag
            <select
              className="vl-select"
              value={refName}
              onChange={(e) => setRefName(e.target.value)}
            >
              {refs.map((r) => (
                <option key={`${r.refType}:${r.refName}`} value={r.refName}>
                  [{r.refType}] {r.refName} ({r.sha.slice(0, 8)})
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="vl-label">
            Branch or Tag Name
            <input
              className="vl-input"
              value={refName}
              onChange={(e) => setRefName(e.target.value)}
              placeholder="main"
            />
          </label>
        )}

        <label className="vl-label">
          Pin Specific Commit SHA (optional)
          <input
            className="vl-input"
            value={targetSha}
            onChange={(e) => setTargetSha(e.target.value)}
            placeholder="Leave empty to use branch latest"
          />
        </label>
        <label className="vl-label">
          Base Commit SHA for Diff (optional)
          <input
            className="vl-input"
            value={baseSha}
            onChange={(e) => setBaseSha(e.target.value)}
            placeholder="40-char hex SHA"
          />
        </label>
      </div>
      <label className="vl-row" style={{ justifyContent: "flex-start" }}>
        <input
          type="checkbox"
          checked={useSampleFixture}
          onChange={(e) => setUseSampleFixture(e.target.checked)}
        />
        <span className="vl-muted">
          Use deterministic local sample fixture (test full DB + verification pipeline without calling GitHub)
        </span>
      </label>
      <div>
        <button
          type="submit"
          disabled={loading}
          className="vl-btn vl-btn-primary"
        >
          <PlayIcon size={14} />
          <span>
            {loading
              ? generationMode === "ai"
                ? "Analysing & Generating AI Report..."
                : "Analysing..."
              : "Start Analysis Run"}
          </span>
        </button>
      </div>
    </form>
  );
}
