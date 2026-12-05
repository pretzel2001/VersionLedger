import type { ExtractedFact } from "../../shared/types";

export function renderOverviewSection(input: {
  repositoryFullName: string;
  commitSha: string;
  refName?: string | null;
  facts: ExtractedFact[];
}): string {
  const projectFacts = input.facts.filter((f) => f.category === "project");
  const lines = [
    `# ${input.repositoryFullName} — Technical Documentation`,
    "",
    `- **Pinned Commit SHA:** \`${input.commitSha}\``,
    `- **Reference:** \`${input.refName ?? "commit"}\``,
    `- **Generation Mode:** Deterministic static analysis`,
    "",
    "## Project Overview",
  ];

  if (projectFacts.length === 0) {
    lines.push("No `package.json` project metadata was detected at this revision.");
  } else {
    for (const fact of projectFacts) {
      lines.push(`- ${fact.statement}`);
    }
  }

  return lines.join("\n");
}
