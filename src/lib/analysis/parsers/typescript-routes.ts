import type { ExtractedEvidence, ExtractedFact, RepositoryFileArtifact } from "../../shared/types";

const NEXT_ROUTE_REGEX = /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s*\(/g;

function inferNextRoutePath(filePath: string): string {
  const normalized = filePath.replace(/\\/g, "/");
  const idx = normalized.indexOf("app/api/");
  const rel = idx >= 0 ? normalized.slice(idx + "app".length) : `/${normalized}`;
  return rel.replace(/\/route\.(ts|tsx|js|jsx)$/, "") || "/";
}

export function parseTypeScriptRoutes(
  file: RepositoryFileArtifact
): { evidence: ExtractedEvidence[]; facts: ExtractedFact[] } {
  const evidence: ExtractedEvidence[] = [];
  const facts: ExtractedFact[] = [];

  const normalized = file.path.replace(/\\/g, "/");
  if (!normalized.endsWith("/route.ts") && !normalized.endsWith("/route.tsx")) {
    return { evidence, facts };
  }

  const lines = file.content.split("\n");
  const methods: Array<{ method: string; line: number }> = [];

  lines.forEach((line, index) => {
    NEXT_ROUTE_REGEX.lastIndex = 0;
    const match = NEXT_ROUTE_REGEX.exec(line);
    if (match) {
      methods.push({ method: match[1], line: index + 1 });
    }
  });

  if (methods.length === 0) {
    return { evidence, facts };
  }

  const routePath = inferNextRoutePath(file.path);
  for (const handler of methods) {
    const key = `route:${file.path}:${handler.method}`;
    evidence.push({
      key,
      evidenceType: "typescript_route",
      repositoryPath: file.path,
      lineStart: handler.line,
      lineEnd: handler.line,
      contentHash: file.sha,
      description: `${handler.method} ${routePath} handler`,
      metadata: { method: handler.method, routePath },
    });

    facts.push({
      category: "api",
      subject: `${handler.method} ${routePath}`,
      statement: `Exposes HTTP ${handler.method} ${routePath} in ${file.path}:${handler.line}.`,
      confidence: "high",
      isInference: false,
      evidenceKeys: [key],
      metadata: { method: handler.method, routePath },
    });
  }

  return { evidence, facts };
}
