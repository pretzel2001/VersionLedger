import type { VerificationCheckInput } from "../../shared/types";

export function checkCiStatus(ciObserved?: {
  available: boolean;
  conclusion?: string | null;
}): VerificationCheckInput {
  if (!ciObserved || !ciObserved.available) {
    return {
      checkType: "ci_status",
      status: "not_run",
      message: "GitHub check-runs were not fetched or none exist for this commit.",
    };
  }

  if (ciObserved.conclusion === "success") {
    return {
      checkType: "ci_status",
      status: "passed",
      message: "GitHub commit CI checks reported success.",
    };
  }

  return {
    checkType: "ci_status",
    status: "inconclusive",
    message: `GitHub commit CI status reported "${ciObserved.conclusion ?? "unknown"}".`,
  };
}
