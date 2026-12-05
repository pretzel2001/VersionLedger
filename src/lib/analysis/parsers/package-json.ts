import type { ExtractedEvidence, ExtractedFact, RepositoryFileArtifact } from "../../shared/types";

export function parsePackageJson(
  file: RepositoryFileArtifact
): { evidence: ExtractedEvidence[]; facts: ExtractedFact[] } {
  const evidence: ExtractedEvidence[] = [];
  const facts: ExtractedFact[] = [];

  try {
    const pkg = JSON.parse(file.content) as {
      name?: string;
      version?: string;
      scripts?: Record<string, string>;
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };

    const key = `pkg:${file.path}`;
    evidence.push({
      key,
      evidenceType: "package_manifest",
      repositoryPath: file.path,
      lineStart: 1,
      lineEnd: Math.max(1, file.content.split("\n").length),
      contentHash: file.sha,
      description: `Package manifest at ${file.path}`,
      metadata: {
        name: pkg.name ?? null,
        version: pkg.version ?? null,
      },
    });

    if (pkg.name) {
      facts.push({
        category: "project",
        subject: pkg.name,
        statement: `Package "${pkg.name}"${pkg.version ? ` (v${pkg.version})` : ""} declared in ${file.path}.`,
        confidence: "high",
        isInference: false,
        evidenceKeys: [key],
      });
    }

    const depNames = Object.keys(pkg.dependencies ?? {});
    if (depNames.length > 0) {
      facts.push({
        category: "dependency",
        subject: file.path,
        statement: `Declares ${depNames.length} runtime dependencies (${depNames.slice(0, 8).join(", ")}${depNames.length > 8 ? ", …" : ""}).`,
        confidence: "high",
        isInference: false,
        evidenceKeys: [key],
        metadata: { dependencies: depNames },
      });
    }

    const scriptNames = Object.keys(pkg.scripts ?? {});
    if (scriptNames.length > 0) {
      facts.push({
        category: "configuration",
        subject: file.path,
        statement: `Defines npm scripts: ${scriptNames.join(", ")}.`,
        confidence: "high",
        isInference: false,
        evidenceKeys: [key],
        metadata: { scripts: scriptNames },
      });
    }
  } catch {
    facts.push({
      category: "configuration",
      subject: file.path,
      statement: `Could not parse ${file.path} as valid JSON.`,
      confidence: "low",
      isInference: false,
      evidenceKeys: [],
    });
  }

  return { evidence, facts };
}
