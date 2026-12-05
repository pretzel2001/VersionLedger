import { generateDocumentationDraft } from "../../documentation/generator";
import type { ExtractedEvidence, ExtractedFact, ImpactRecord } from "../../shared/types";
import { createAgentResult, type AgentResult } from "../contracts";

export function runDocumentationGenerationSkill(input: {
  repositoryFullName: string;
  commitSha: string;
  refName?: string | null;
  facts: ExtractedFact[];
  evidence: ExtractedEvidence[];
  impacts: ImpactRecord[];
  skippedFiles: Array<{ path: string; reason: string }>;
}): AgentResult<ReturnType<typeof generateDocumentationDraft>> {
  const draft = generateDocumentationDraft(input);
  return createAgentResult("completed", draft);
}
