import type {
  ExtractedEvidence,
  ExtractedFact,
  VerificationCheckInput,
} from "../shared/types";
import { checkApiReferences } from "./checks/api-reference";
import { checkCiStatus } from "./checks/ci-status";
import { checkFileReferences } from "./checks/file-reference";
import { checkMarkdownLinks } from "./checks/markdown-links";
import { checkSchemaReferences } from "./checks/schema-reference";

export function runVerificationSuite(input: {
  markdown: string;
  facts: ExtractedFact[];
  evidence: ExtractedEvidence[];
  ciObserved?: { available: boolean; conclusion?: string | null };
}): VerificationCheckInput[] {
  return [
    checkFileReferences(input.markdown, input.evidence),
    checkApiReferences(input.facts, input.evidence),
    checkSchemaReferences(input.facts, input.evidence),
    checkMarkdownLinks(input.markdown),
    checkCiStatus(input.ciObserved),
  ];
}
