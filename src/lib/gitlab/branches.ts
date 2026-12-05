import "server-only";

import { gitlabFetchJson } from "./client";

interface RawGitLabRef {
  name: string;
  commit: { id: string };
}

export async function listGitLabBranches(
  projectIdOrPath: string,
  token?: string | null,
  baseUrl?: string | null
) {
  const rows = await gitlabFetchJson<RawGitLabRef[]>(
    `/projects/${encodeURIComponent(projectIdOrPath)}/repository/branches?per_page=30`,
    { token, baseUrl }
  );
  return rows.map((b) => ({
    refName: b.name,
    refType: "branch" as const,
    sha: b.commit.id,
  }));
}

export async function listGitLabTags(
  projectIdOrPath: string,
  token?: string | null,
  baseUrl?: string | null
) {
  const rows = await gitlabFetchJson<RawGitLabRef[]>(
    `/projects/${encodeURIComponent(projectIdOrPath)}/repository/tags?per_page=20`,
    { token, baseUrl }
  );
  return rows.map((t) => ({
    refName: t.name,
    refType: "tag" as const,
    sha: t.commit.id,
  }));
}
