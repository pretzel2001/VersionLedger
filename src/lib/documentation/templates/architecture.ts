import type { ExtractedFact, ImpactRecord } from "../../shared/types";

export function renderArchitectureSection(input: {
  facts: ExtractedFact[];
  impacts: ImpactRecord[];
}): string {
  const configFacts = input.facts.filter(
    (f) => f.category === "dependency" || f.category === "configuration" || f.category === "documentation"
  );

  const lines = ["## Architecture & Dependencies"];
  if (configFacts.length === 0) {
    lines.push("No dependency or configuration manifests were extracted.");
  } else {
    for (const fact of configFacts) {
      lines.push(`- ${fact.statement}`);
    }
  }

  if (input.impacts.length > 0) {
    lines.push("", "## Change Impact vs Base Revision");
    for (const impact of input.impacts) {
      lines.push(
        `- \`${impact.filePath}\` (${impact.changeType}) -> **${impact.impactType}** (${impact.affectedSection ?? "General"}): ${impact.rationale}`
      );
    }
  }

  return lines.join("\n");
}
