import type {
  ExtractedEvidence,
  ExtractedFact,
  VerificationCheckInput,
} from "../../shared/types";
import { runVerificationSuite } from "../../verification/verification-runner";
import { createAgentResult, type AgentResult } from "../contracts";

export function runDocumentationVerificationSkill(input: {
  markdown: string;
  facts: ExtractedFact[];
  evidence: ExtractedEvidence[];
}): AgentResult<VerificationCheckInput[]> {
  const checks = runVerificationSuite(input);
  const hasFailures = checks.some((c) => c.status === "failed");
  return createAgentResult(hasFailures ? "partial" : "completed", checks);
}
