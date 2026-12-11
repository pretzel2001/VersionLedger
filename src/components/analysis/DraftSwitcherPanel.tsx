"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DocumentationViewer } from "../documentation/DocumentationViewer";
import { SparklesIcon } from "../shared/Icons";
import { ToastMessage } from "../shared/ToastMessage";
import { PublishDraftActions } from "./PublishDraftActions";

export interface DraftOption {
  id: string;
  draftNumber: number;
  generatorVersion: string | null;
  status: string;
  createdAt: string;
  renderedHtml: string;
}

function isAiDraft(generatorVersion: string | null): boolean {
  if (!generatorVersion) return false;
  return (
    generatorVersion.startsWith("ollama:") ||
    generatorVersion.startsWith("openrouter:")
  );
}

function formatDraftLabel(draft: DraftOption): string {
  const kind = isAiDraft(draft.generatorVersion)
    ? `AI-Generated (${draft.generatorVersion})`
    : `Parsed (${draft.generatorVersion ?? "deterministic"})`;
  return `Draft #${draft.draftNumber} · ${kind}`;
}

export function DraftSwitcherPanel({
  analysisRunId,
  drafts,
  hasFailedChecks,
  alreadyCompleted,
}: {
  analysisRunId: string;
  drafts: DraftOption[];
  hasFailedChecks: boolean;
  alreadyCompleted: boolean;
}) {
  const router = useRouter();
  const [selectedDraftId, setSelectedDraftId] = useState<string>(
    drafts[0]?.id ?? ""
  );
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuccess, setAiSuccess] = useState<string | null>(null);

  const selectedDraft =
    drafts.find((d) => d.id === selectedDraftId) ?? drafts[0] ?? null;
  const hasAiDraft = drafts.some((d) => isAiDraft(d.generatorVersion));

  async function handleGenerateAiDraft() {
    setGeneratingAi(true);
    setAiError(null);
    setAiSuccess(null);

    try {
      const res = await fetch(`/api/analysis/${analysisRunId}/ai-draft`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        draft?: { id: string; draftNumber: number; generatorVersion?: string };
        error?: string;
      };
      if (!res.ok || !data.draft?.id) {
        setAiError(data.error ?? "Failed to generate AI draft with Ollama");
        return;
      }
      setSelectedDraftId(data.draft.id);
      setAiSuccess(
        `Generated AI Draft #${data.draft.draftNumber} (${data.draft.generatorVersion ?? "ollama"}) without altering your Parsed draft.`
      );
      router.refresh();
    } catch {
      setAiError("Network error calling local Ollama AI generator");
    } finally {
      setGeneratingAi(false);
    }
  }

  return (
    <div className="vl-stack">
      <PublishDraftActions
        analysisRunId={analysisRunId}
        draftId={selectedDraft?.id ?? null}
        hasFailedChecks={hasFailedChecks}
        alreadyCompleted={alreadyCompleted}
      />

      <div className="vl-card vl-stack">
        <div className="vl-row">
          <div>
            <h2 className="vl-h2">Report Drafts ({drafts.length})</h2>
            <p className="vl-muted" style={{ margin: 0 }}>
              Compare Parsed vs AI-Generated drafts side by side. Selecting a draft updates which version gets published.
            </p>
          </div>
          {!alreadyCompleted && (
            <button
              type="button"
              disabled={generatingAi}
              onClick={handleGenerateAiDraft}
              className="vl-btn vl-btn-primary"
            >
              <SparklesIcon size={14} />
              <span>
                {generatingAi
                  ? "Generating via Ollama..."
                  : hasAiDraft
                    ? "Regenerate AI Draft (Ollama)"
                    : "Generate AI Draft (Ollama)"}
              </span>
            </button>
          )}
        </div>

        <ToastMessage
          message={aiError}
          variant="error"
          onDismiss={() => setAiError(null)}
        />
        <ToastMessage
          message={aiSuccess}
          variant="success"
          onDismiss={() => setAiSuccess(null)}
        />

        {drafts.length > 0 && (
          <div className="vl-row" style={{ justifyContent: "flex-start", gap: "8px" }}>
            {drafts.map((draft) => {
              const active = selectedDraft?.id === draft.id;
              return (
                <button
                  key={draft.id}
                  type="button"
                  onClick={() => setSelectedDraftId(draft.id)}
                  className={`vl-btn ${active ? "vl-btn-primary" : ""}`}
                >
                  {formatDraftLabel(draft)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedDraft ? (
        <div className="vl-stack">
          <div className="vl-row">
            <h2 className="vl-h2" style={{ margin: 0 }}>
              {formatDraftLabel(selectedDraft)}
            </h2>
            <span className="vl-badge">
              {isAiDraft(selectedDraft.generatorVersion)
                ? "AI-Assisted"
                : "Parsed (Deterministic)"}
            </span>
          </div>
          <DocumentationViewer renderedHtml={selectedDraft.renderedHtml} />
        </div>
      ) : (
        <div className="vl-card vl-muted">No draft generated.</div>
      )}
    </div>
  );
}
