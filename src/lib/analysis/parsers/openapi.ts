import type { ExtractedEvidence, ExtractedFact, RepositoryFileArtifact } from "../../shared/types";

export function parseOpenApi(
  file: RepositoryFileArtifact
): { evidence: ExtractedEvidence[]; facts: ExtractedFact[] } {
  const evidence: ExtractedEvidence[] = [];
  const facts: ExtractedFact[] = [];

  if (!file.path.toLowerCase().endsWith(".json")) {
    const key = `openapi:${file.path}`;
    evidence.push({
      key,
      evidenceType: "openapi",
      repositoryPath: file.path,
      lineStart: 1,
      lineEnd: Math.max(1, file.content.split("\n").length),
      contentHash: file.sha,
      description: `OpenAPI YAML specification detected at ${file.path}`,
    });
    facts.push({
      category: "api",
      subject: file.path,
      statement: `OpenAPI specification file present at ${file.path} (YAML path extraction is not parsed in MVP).`,
      confidence: "medium",
      isInference: false,
      evidenceKeys: [key],
    });
    return { evidence, facts };
  }

  try {
    const spec = JSON.parse(file.content) as {
      openapi?: string;
      swagger?: string;
      info?: { title?: string; version?: string };
      paths?: Record<string, Record<string, unknown>>;
    };

    const key = `openapi:${file.path}`;
    const pathEntries = Object.entries(spec.paths ?? {});
    evidence.push({
      key,
      evidenceType: "openapi",
      repositoryPath: file.path,
      lineStart: 1,
      lineEnd: Math.max(1, file.content.split("\n").length),
      contentHash: file.sha,
      description: `OpenAPI ${spec.openapi ?? spec.swagger ?? ""} spec (${pathEntries.length} paths)`,
      metadata: {
        paths: pathEntries.map(([p, methods]) => ({
          path: p,
          methods: Object.keys(methods).map((m) => m.toUpperCase()),
        })),
      },
    });

    facts.push({
      category: "api",
      subject: spec.info?.title ?? file.path,
      statement: `OpenAPI spec "${spec.info?.title ?? file.path}" declares ${pathEntries.length} endpoint path(s).`,
      confidence: "high",
      isInference: false,
      evidenceKeys: [key],
    });
  } catch {
    // Ignore invalid JSON OpenAPI
  }

  return { evidence, facts };
}
