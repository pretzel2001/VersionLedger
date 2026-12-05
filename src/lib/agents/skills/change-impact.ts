import { buildChangeImpacts } from "../../change-impact/impact-analyzer";
import type { GitHubChangedFile } from "../../github/comparisons";
import type { ExtractedEvidence, ImpactRecord } from "../../shared/types";
import { createAgentResult, type AgentResult } from "../contracts";

export function runChangeImpactSkill(input: {
  changedFiles: GitHubChangedFile[];
  commitSha: string;
}): AgentResult<{ impacts: ImpactRecord[]; evidence: ExtractedEvidence[] }> {
  const result = buildChangeImpacts(input.changedFiles, input.commitSha);
  return createAgentResult("completed", result);
}
