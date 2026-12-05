import type { GitHubChangedFile } from "../github/comparisons";
import type { ExtractedEvidence, ImpactRecord } from "../shared/types";
import { classifyFileImpact } from "./change-mapper";

function mapChangeType(status: string): ImpactRecord["changeType"] {
  if (status === "added") return "added";
  if (status === "removed" || status === "deleted") return "deleted";
  if (status === "renamed") return "renamed";
  return "modified";
}

export function buildChangeImpacts(
  changedFiles: GitHubChangedFile[],
  commitSha: string
): { impacts: ImpactRecord[]; evidence: ExtractedEvidence[] } {
  const impacts: ImpactRecord[] = [];
  const evidence: ExtractedEvidence[] = [];

  for (const file of changedFiles) {
    const { impactType, affectedSection } = classifyFileImpact(file.filename);
    const evidenceKey = `diff:${commitSha}:${file.filename}`;

    evidence.push({
      key: evidenceKey,
      evidenceType: "commit_diff",
      repositoryPath: file.filename,
      lineStart: null,
      lineEnd: null,
      contentHash: null,
      description: `Git diff (${file.status}: +${file.additions}/-${file.deletions})`,
      metadata: { additions: file.additions, deletions: file.deletions },
    });

    impacts.push({
      filePath: file.filename,
      oldFilePath: file.previousFilename ?? null,
      changeType: mapChangeType(file.status),
      impactType,
      affectedSection,
      rationale: `Heuristic classification based on path "${file.filename}" (${file.status}, +${file.additions}/-${file.deletions}).`,
      confidence: impactType === "other" ? "low" : "medium",
      evidenceKey,
    });
  }

  return { impacts, evidence };
}
