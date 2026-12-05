import "server-only";

import { graphFetchJson } from "./client";
import { buildTeamsSnapshotMessage } from "./message-builder";

interface GraphListResponse<T> {
  value: T[];
}

export async function listJoinedTeams(accessToken: string) {
  const res = await graphFetchJson<
    GraphListResponse<{ id: string; displayName: string; description?: string }>
  >("/me/joinedTeams", accessToken);
  return res.value;
}

export async function listTeamChannels(accessToken: string, teamId: string) {
  const res = await graphFetchJson<
    GraphListResponse<{ id: string; displayName: string; membershipType?: string }>
  >(`/teams/${encodeURIComponent(teamId)}/channels`, accessToken);
  return res.value;
}

export async function sendTeamsChannelMessage(input: {
  accessToken: string;
  teamId: string;
  channelId: string;
  repositoryFullName: string;
  versionLabel: string;
  commitSha: string;
  snapshotUrl: string;
  verificationSummary: Record<string, unknown>;
}) {
  const payload = buildTeamsSnapshotMessage(input);
  const res = await graphFetchJson<{ id: string }>(
    `/teams/${encodeURIComponent(input.teamId)}/channels/${encodeURIComponent(input.channelId)}/messages`,
    input.accessToken,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
  return res;
}
