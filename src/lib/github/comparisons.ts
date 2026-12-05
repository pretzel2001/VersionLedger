import "server-only";

import { githubFetchJson } from "./client";

export interface GitHubChangedFile {
  filename: string;
  previousFilename?: string;
  status: "added" | "modified" | "removed" | "renamed" | string;
  additions: number;
  deletions: number;
}

interface RawCompareResponse {
  status: string;
  ahead_by: number;
  behind_by: number;
  files?: Array<{
    filename: string;
    previous_filename?: string;
    status: string;
    additions: number;
    deletions: number;
  }>;
}

export async function compareGitHubCommits(
  owner: string,
  repo: string,
  baseSha: string,
  headSha: string,
  token?: string | null
): Promise<GitHubChangedFile[]> {
  const res = await githubFetchJson<RawCompareResponse>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/compare/${encodeURIComponent(baseSha)}...${encodeURIComponent(headSha)}`,
    { token }
  );

  return (res.files ?? []).map((f) => ({
    filename: f.filename,
    previousFilename: f.previous_filename,
    status: f.status,
    additions: f.additions,
    deletions: f.deletions,
  }));
}
