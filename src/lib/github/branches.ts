import "server-only";

import { githubFetchJson } from "./client";

interface RawGitHubBranch {
  name: string;
  commit: { sha: string };
}

interface RawGitHubTag {
  name: string;
  commit: { sha: string };
}

export async function listGitHubBranches(
  owner: string,
  repo: string,
  token?: string | null
) {
  const rows = await githubFetchJson<RawGitHubBranch[]>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches?per_page=30`,
    { token }
  );
  return rows.map((b) => ({
    refName: b.name,
    refType: "branch" as const,
    sha: b.commit.sha,
  }));
}

export async function listGitHubTags(
  owner: string,
  repo: string,
  token?: string | null
) {
  const rows = await githubFetchJson<RawGitHubTag[]>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/tags?per_page=20`,
    { token }
  );
  return rows.map((t) => ({
    refName: t.name,
    refType: "tag" as const,
    sha: t.commit.sha,
  }));
}
