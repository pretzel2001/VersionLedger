import type { ExtractedEvidence, VerificationCheckInput } from "../../shared/types";

export function checkFileReferences(
  markdown: string,
  evidence: ExtractedEvidence[]
): VerificationCheckInput {
  const knownPaths = new Set(
    evidence.map((e) => e.repositoryPath).filter((p): p is string => Boolean(p))
  );

  if (knownPaths.size === 0) {
    return {
      checkType: "file_reference",
      status: "not_run",
      message: "No repository file evidence was collected to verify file references against.",
    };
  }

  const backtickPaths = Array.from(markdown.matchAll(/`([A-Za-z0-9_./-]+\.[A-Za-z0-9]+)(?::\d+(?:-\d+)?)?`/g))
    .map((m) => m[1])
    .filter((p) => p.includes("/") || p === "package.json");

  const missing = backtickPaths.filter((p) => !knownPaths.has(p));
  if (missing.length > 0) {
    return {
      checkType: "file_reference",
      status: "failed",
      message: `${missing.length} referenced file path(s) lack matching evidence: ${missing.slice(0, 5).join(", ")}`,
      details: { missing },
    };
  }

  return {
    checkType: "file_reference",
    status: "passed",
    message: `Verified ${backtickPaths.length} file path reference(s) against pinned commit evidence.`,
    details: { checkedCount: backtickPaths.length },
  };
}
