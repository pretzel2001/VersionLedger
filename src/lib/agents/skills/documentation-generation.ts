import { generateDocumentationDraft } from "../../documentation/generator";
import { getConfiguredLlmProvider } from "../../llm";
import type {
  ExtractedEvidence,
  ExtractedFact,
  ImpactRecord,
} from "../../shared/types";
import { createAgentResult, type AgentResult } from "../contracts";

export function runDocumentationGenerationSkill(input: {
  repositoryFullName: string;
  commitSha: string;
  baseCommitSha?: string | null;
  refName?: string | null;
  facts: ExtractedFact[];
  evidence: ExtractedEvidence[];
  impacts: ImpactRecord[];
  skippedFiles: Array<{ path: string; reason: string }>;
}): AgentResult<ReturnType<typeof generateDocumentationDraft>> {
  const draft = generateDocumentationDraft(input);
  return createAgentResult("completed", draft);
}

export async function runAiDocumentationGenerationSkill(input: {
  repositoryFullName: string;
  commitSha: string;
  baseCommitSha?: string | null;
  refName?: string | null;
  facts: ExtractedFact[];
  evidence: ExtractedEvidence[];
  impacts: ImpactRecord[];
  skippedFiles: Array<{ path: string; reason: string }>;
}): Promise<
  AgentResult<
    ReturnType<typeof generateDocumentationDraft> & {
      fallbackUsed: boolean;
      durationMs?: number;
    }
  >
> {
  try {
    const provider = getConfiguredLlmProvider();
    const aiResult = await provider.generateReportNarrative({
      repositoryFullName: input.repositoryFullName,
      commitSha: input.commitSha,
      baseCommitSha: input.baseCommitSha,
      refName: input.refName,
      facts: input.facts,
      evidence: input.evidence,
      impacts: input.impacts,
      skippedFiles: input.skippedFiles,
    });

    const draft = generateDocumentationDraft({
      ...input,
      aiResult,
    });

    return createAgentResult("completed", {
      ...draft,
      fallbackUsed: false,
      durationMs: aiResult.durationMs,
    });
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : "AI provider failed";
    const fallbackDraft = generateDocumentationDraft(input);
    return createAgentResult(
      "partial",
      {
        ...fallbackDraft,
        fallbackUsed: true,
      },
      [`AI generation unavailable (${reason}); used deterministic template.`]
    );
  }
}
