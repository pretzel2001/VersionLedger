import { createHash } from "node:crypto";
import type { ExtractedEvidence } from "../shared/types";

export function computeContentHash(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

export function deduplicateEvidence(items: ExtractedEvidence[]): ExtractedEvidence[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.key)) return false;
    seen.add(item.key);
    return true;
  });
}
