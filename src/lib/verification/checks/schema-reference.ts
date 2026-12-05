import type { ExtractedEvidence, ExtractedFact, VerificationCheckInput } from "../../shared/types";

export function checkSchemaReferences(
  facts: ExtractedFact[],
  evidence: ExtractedEvidence[]
): VerificationCheckInput {
  const dataFacts = facts.filter((f) => f.category === "data");
  const sqlEvidence = evidence.filter((e) => e.evidenceType === "sql_schema");

  if (dataFacts.length === 0 && sqlEvidence.length === 0) {
    return {
      checkType: "schema_reference",
      status: "not_run",
      message: "No SQL schema definitions were detected in the analysed commit.",
    };
  }

  const ungrounded = dataFacts.filter((f) => f.evidenceKeys.length === 0);
  if (ungrounded.length > 0) {
    return {
      checkType: "schema_reference",
      status: "failed",
      message: `${ungrounded.length} schema claim(s) lack SQL definition evidence.`,
    };
  }

  return {
    checkType: "schema_reference",
    status: "passed",
    message: `Verified ${dataFacts.length} schema claim(s) against ${sqlEvidence.length} SQL evidence item(s).`,
  };
}
