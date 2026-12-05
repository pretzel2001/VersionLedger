import { computeContentHash } from "../analysis/evidence-extractor";
import type { LlmReportResult } from "../llm/provider";
import { GENERATOR_VERSION } from "../shared/constants";
import type { ExtractedEvidence, ExtractedFact, ImpactRecord } from "../shared/types";
import { renderApiReferenceSection } from "./templates/api-reference";
import { renderArchitectureSection } from "./templates/architecture";
import { renderDatabaseReferenceSection } from "./templates/database-reference";
import { renderOverviewSection } from "./templates/overview";

export function generateDocumentationDraft(input: {
  repositoryFullName: string;
  commitSha: string;
  baseCommitSha?: string | null;
  refName?: string | null;
  facts: ExtractedFact[];
  evidence: ExtractedEvidence[];
  impacts: ImpactRecord[];
  skippedFiles: Array<{ path: string; reason: string }>;
  aiResult?: LlmReportResult | null;
}): {
  contentMarkdown: string;
  contentHash: string;
  generatorVersion: string;
} {
  const ai = input.aiResult?.narrative ?? null;
  const modeLabel = input.aiResult
    ? `Hybrid AI-assisted (${input.aiResult.generatorVersion})`
    : "Deterministic static analysis";

  const overviewBase = renderOverviewSection({
    repositoryFullName: input.repositoryFullName,
    commitSha: input.commitSha,
    refName: input.refName,
    facts: input.facts,
  }).replace(
    "- **Generation Mode:** Deterministic static analysis",
    `- **Generation Mode:** ${modeLabel}`
  );

  const overviewSection = ai
    ? `${overviewBase}\n\n${ai.overviewSummary}`
    : overviewBase;

  const archBase = renderArchitectureSection({
    facts: input.facts,
    impacts: input.impacts,
  });
  const archParts = [archBase];
  if (ai?.architectureSummary) {
    archParts.push(`**AI Summary:** ${ai.architectureSummary}`);
  }
  if (ai?.changeImpactSummary) {
    archParts.push(
      `**Change Impact Summary${input.baseCommitSha ? ` (vs \`${input.baseCommitSha.slice(0, 10)}\`)` : ""}:** ${ai.changeImpactSummary}`
    );
  }
  const archSection = archParts.join("\n\n");

  const apiBase = renderApiReferenceSection(input.facts);
  const apiSection = ai?.apiSummary ? `${apiBase}\n\n**Summary:** ${ai.apiSummary}` : apiBase;

  const dbBase = renderDatabaseReferenceSection(input.facts);
  const dbSection = ai?.dataModelSummary
    ? `${dbBase}\n\n**Summary:** ${ai.dataModelSummary}`
    : dbBase;

  const sections = [overviewSection, archSection, apiSection, dbSection];

  if (ai && ai.inferredNotes.length > 0) {
    const noteLines = ["## AI Inferred Notes"];
    for (const note of ai.inferredNotes) {
      const cites =
        note.citedEvidenceKeys.length > 0
          ? ` *(evidence: ${note.citedEvidenceKeys.map((k) => `\`${k}\``).join(", ")})*`
          : "";
      noteLines.push(`- ${note.statement}${cites}`);
    }
    sections.push(noteLines.join("\n"));
  }

  const evidenceLines = ["## Evidence Inventory"];
  if (input.evidence.length === 0) {
    evidenceLines.push("No evidence items recorded for this run.");
  } else {
    for (const item of input.evidence) {
      const range =
        item.lineStart != null
          ? item.lineEnd != null && item.lineEnd !== item.lineStart
            ? `:${item.lineStart}-${item.lineEnd}`
            : `:${item.lineStart}`
          : "";
      evidenceLines.push(
        `- \`${item.repositoryPath ?? "unknown"}${range}\` (${item.evidenceType}): ${item.description}`
      );
    }
  }
  sections.push(evidenceLines.join("\n"));

  const unknownLines = ["## Unknowns & Skipped Artefacts"];
  if (input.skippedFiles.length === 0) {
    unknownLines.push(
      "Runtime behaviour and unparsed source files are not inferred without static evidence."
    );
  } else {
    for (const skipped of input.skippedFiles.slice(0, 25)) {
      unknownLines.push(`- \`${skipped.path}\`: ${skipped.reason}`);
    }
    unknownLines.push(
      "- Runtime behaviour and unexecuted tests remain unverified unless CI check-runs are available."
    );
  }
  sections.push(unknownLines.join("\n"));

  const contentMarkdown = sections.join("\n\n") + "\n";
  return {
    contentMarkdown,
    contentHash: computeContentHash(contentMarkdown),
    generatorVersion: input.aiResult?.generatorVersion ?? GENERATOR_VERSION,
  };
}
