import "server-only";

import { publishSnapshotService } from "../../documentation/snapshot-service";
import { createAgentResult } from "../contracts";

export async function runSnapshotManagementSkill(input: {
  workspaceId: string;
  userId: string;
  analysisRunId: string;
  draftId: string;
  versionLabel?: string;
  refName?: string;
  allowFailedChecks?: boolean;
}) {
  const snapshot = await publishSnapshotService(input);
  return createAgentResult("completed", snapshot);
}
