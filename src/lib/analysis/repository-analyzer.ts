import type { AnalysisOutput, ExtractedFact, RepositoryFileArtifact } from "../shared/types";
import { deduplicateEvidence } from "./evidence-extractor";
import { classifyRepositoryFile } from "./file-classifier";
import { parseMarkdownFile } from "./parsers/markdown";
import { parseOpenApi } from "./parsers/openapi";
import { parsePackageJson } from "./parsers/package-json";
import { parseSqlSchema } from "./parsers/sql-schema";
import { parseTypeScriptRoutes } from "./parsers/typescript-routes";

export function analyzeRepositoryArtifacts(
  files: RepositoryFileArtifact[],
  initialSkipped: Array<{ path: string; reason: string }> = []
): AnalysisOutput {
  const allEvidence = [];
  const allFacts: ExtractedFact[] = [];
  const skippedFiles = [...initialSkipped];
  let supportedFilesCount = 0;

  for (const file of files) {
    const kind = classifyRepositoryFile(file.path);
    if (kind === "unsupported") {
      skippedFiles.push({ path: file.path, reason: "Unsupported file type in MVP" });
      continue;
    }

    supportedFilesCount += 1;
    const result =
      kind === "package_json"
        ? parsePackageJson(file)
        : kind === "typescript_route"
          ? parseTypeScriptRoutes(file)
          : kind === "openapi"
            ? parseOpenApi(file)
            : kind === "sql_schema"
              ? parseSqlSchema(file)
              : parseMarkdownFile(file);

    allEvidence.push(...result.evidence);
    allFacts.push(...result.facts);
  }

  return {
    evidence: deduplicateEvidence(allEvidence),
    facts: allFacts,
    skippedFiles,
    supportedFilesCount,
  };
}
