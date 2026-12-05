import type { ExtractedFact } from "../../shared/types";

export function renderDatabaseReferenceSection(facts: ExtractedFact[]): string {
  const dataFacts = facts.filter((f) => f.category === "data");
  const lines = ["## Data Model & SQL Schema"];

  if (dataFacts.length === 0) {
    lines.push("No SQL `CREATE TABLE` definitions were detected in analysed `.sql` files.");
    return lines.join("\n");
  }

  for (const fact of dataFacts) {
    lines.push(`- ${fact.statement}`);
  }
  return lines.join("\n");
}
