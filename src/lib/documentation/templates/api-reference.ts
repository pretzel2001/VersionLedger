import type { ExtractedFact } from "../../shared/types";

export function renderApiReferenceSection(facts: ExtractedFact[]): string {
  const apiFacts = facts.filter((f) => f.category === "api");
  const lines = ["## API Reference"];

  if (apiFacts.length === 0) {
    lines.push("No supported Next.js route handlers or OpenAPI specifications were found.");
    return lines.join("\n");
  }

  for (const fact of apiFacts) {
    lines.push(`- ${fact.statement}`);
  }
  return lines.join("\n");
}
