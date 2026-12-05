import { computeContentHash } from "../analysis/evidence-extractor";
import { GENERATOR_VERSION } from "../shared/constants";
import type { ExtractedEvidence, ExtractedFact, ImpactRecord } from "../shared/types";
import { renderApiReferenceSection } from "./templates/api-reference";
import { renderArchitectureSection } from "./templates/architecture";
import { renderDatabaseReferenceSection } from "./templates/database-reference";
import { renderOverviewSection } from "./templates/overview";

export function generateDocumentationDraft(input: {
  repositoryFullName: string;
  commitSha: string;
  refName?: string | null;
  facts: ExtractedFact[];
  evidence: ExtractedEvidence[];
  impacts: ImpactRecord[];
  skippedFiles: Array<{ path: string; reason: string }>;
}): {
  contentMarkdown: string;
  contentHash: string;
  generatorVersion: string;
} {
  const sections = [
    renderOverviewSection({
      repositoryFullName: input.repositoryFullName,
      commitSha: input.commitSha,
      refName: input.refName,
      facts: input.facts,
    }),
    renderArchitectureSection({
      facts: input.facts,
      impacts: input.impacts,
    }),
    renderApiReferenceSection(input.facts),
    renderDatabaseReferenceSection(input.facts),
  ];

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
  }
  sections.push(unknownLines.join("\n"));

  const contentMarkdown = sections.join("\n\n") + "\n";
  return {
    contentMarkdown,
    contentHash: computeContentHash(contentMarkdown),
    generatorVersion: GENERATOR_VERSION,
  };
}
