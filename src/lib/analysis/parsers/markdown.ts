import type { ExtractedEvidence, ExtractedFact, RepositoryFileArtifact } from "../../shared/types";

export function parseMarkdownFile(
  file: RepositoryFileArtifact
): { evidence: ExtractedEvidence[]; facts: ExtractedFact[] } {
  const evidence: ExtractedEvidence[] = [];
  const facts: ExtractedFact[] = [];
  const lines = file.content.split("\n");

  const headings = lines
    .map((line, i) => {
      const m = /^(#{1,3})\s+(.+)$/.exec(line.trim());
      return m ? { level: m[1].length, text: m[2].trim(), line: i + 1 } : null;
    })
    .filter((x): x is { level: number; text: string; line: number } => x !== null);

  const key = `md:${file.path}`;
  evidence.push({
    key,
    evidenceType: "markdown_doc",
    repositoryPath: file.path,
    lineStart: 1,
    lineEnd: Math.max(1, lines.length),
    contentHash: file.sha,
    description: `Markdown document (${headings.length} headings)`,
    metadata: { headings: headings.slice(0, 12) },
  });

  const title = headings[0]?.text ?? file.path;
  facts.push({
    category: "documentation",
    subject: file.path,
    statement: `Existing documentation "${title}" in ${file.path} (${headings.length} top headings).`,
    confidence: "high",
    isInference: false,
    evidenceKeys: [key],
  });

  return { evidence, facts };
}
