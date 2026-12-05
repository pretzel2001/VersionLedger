import type { ExtractedEvidence, ExtractedFact, RepositoryFileArtifact } from "../../shared/types";

const CREATE_TABLE_REGEX =
  /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?([A-Za-z_][A-Za-z0-9_]*)"?\.)?"?([A-Za-z_][A-Za-z0-9_]*)"?/i;

export function parseSqlSchema(
  file: RepositoryFileArtifact
): { evidence: ExtractedEvidence[]; facts: ExtractedFact[] } {
  const evidence: ExtractedEvidence[] = [];
  const facts: ExtractedFact[] = [];
  const lines = file.content.split("\n");

  lines.forEach((line, index) => {
    const match = CREATE_TABLE_REGEX.exec(line);
    if (!match) return;

    const tableName = match[2];
    const lineNumber = index + 1;
    const key = `sql:${file.path}:${tableName}:${lineNumber}`;

    evidence.push({
      key,
      evidenceType: "sql_schema",
      repositoryPath: file.path,
      lineStart: lineNumber,
      lineEnd: lineNumber,
      contentHash: file.sha,
      description: `SQL table definition "${tableName}"`,
      metadata: { tableName },
    });

    facts.push({
      category: "data",
      subject: tableName,
      statement: `Defines SQL table "${tableName}" in ${file.path}:${lineNumber}.`,
      confidence: "high",
      isInference: false,
      evidenceKeys: [key],
      metadata: { tableName },
    });
  });

  return { evidence, facts };
}
