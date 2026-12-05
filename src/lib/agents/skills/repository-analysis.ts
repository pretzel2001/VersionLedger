import { analyzeRepositoryArtifacts } from "../../analysis/repository-analyzer";
import type { AnalysisOutput, RepositoryFileArtifact } from "../../shared/types";
import { createAgentResult, type AgentResult } from "../contracts";

export function runRepositoryAnalysisSkill(input: {
  files: RepositoryFileArtifact[];
  skipped: Array<{ path: string; reason: string }>;
}): AgentResult<AnalysisOutput> {
  const output = analyzeRepositoryArtifacts(input.files, input.skipped);
  const warnings =
    output.supportedFilesCount === 0
      ? ["No supported manifest, route, OpenAPI, SQL, or Markdown files were found."]
      : [];

  return createAgentResult(
    output.supportedFilesCount === 0 ? "partial" : "completed",
    output,
    warnings
  );
}
