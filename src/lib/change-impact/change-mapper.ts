import type { ImpactRecord } from "../shared/types";

export function classifyFileImpact(filePath: string): {
  impactType: ImpactRecord["impactType"];
  affectedSection: string;
} {
  const lower = filePath.toLowerCase().replace(/\\/g, "/");

  if (lower.includes("/api/") || lower.endsWith("openapi.json") || lower.endsWith("openapi.yaml")) {
    return { impactType: "api", affectedSection: "API Reference" };
  }
  if (lower.endsWith(".sql") || lower.includes("/db/") || lower.includes("/migrations/")) {
    return { impactType: "database", affectedSection: "Data Model & Schema" };
  }
  if (lower.endsWith("package.json") || lower.endsWith("package-lock.json")) {
    return { impactType: "dependency", affectedSection: "Dependencies & Runtime" };
  }
  if (lower.includes("test") || lower.endsWith(".spec.ts") || lower.endsWith(".test.ts")) {
    return { impactType: "test", affectedSection: "Verification & Tests" };
  }
  if (lower.endsWith(".md")) {
    return { impactType: "documentation", affectedSection: "Existing Documentation" };
  }
  if (lower.endsWith(".json") || lower.endsWith(".ts") || lower.endsWith(".config.ts")) {
    return { impactType: "configuration", affectedSection: "Architecture & Configuration" };
  }
  return { impactType: "other", affectedSection: "General" };
}
