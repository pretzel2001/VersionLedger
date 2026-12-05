import type { ExtractedEvidence, ExtractedFact, VerificationCheckInput } from "../../shared/types";

export function checkApiReferences(
  facts: ExtractedFact[],
  evidence: ExtractedEvidence[]
): VerificationCheckInput {
  const apiFacts = facts.filter((f) => f.category === "api");
  const apiEvidence = evidence.filter(
    (e) => e.evidenceType === "typescript_route" || e.evidenceType === "openapi"
  );

  if (apiFacts.length === 0 && apiEvidence.length === 0) {
    return {
      checkType: "api_reference",
      status: "not_run",
      message: "No API routes or OpenAPI specs were detected in the analysed commit.",
    };
  }

  const ungrounded = apiFacts.filter((f) => f.evidenceKeys.length === 0);
  if (ungrounded.length > 0) {
    return {
      checkType: "api_reference",
      status: "failed",
      message: `${ungrounded.length} API claim(s) lack supporting route or OpenAPI evidence.`,
    };
  }

  return {
    checkType: "api_reference",
    status: "passed",
    message: `Verified ${apiFacts.length} API claim(s) against ${apiEvidence.length} route/OpenAPI evidence item(s).`,
  };
}
