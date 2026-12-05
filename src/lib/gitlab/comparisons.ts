import "server-only";

import type { GitHubChangedFile } from "../github/comparisons";
import { gitlabFetchJson } from "./client";

interface RawGitLabCompareResponse {
  diffs?: Array<{
    old_path: string;
    new_path: string;
    new_file: boolean;
    renamed_file: boolean;
    deleted_file: boolean;
  }>;
}

export async function compareGitLabCommits(
  projectIdOrPath: string,
  baseSha: string,
  headSha: string,
  token?: string | null,
  baseUrl?: string | null
): Promise<GitHubChangedFile[]> {
  const res = await gitlabFetchJson<RawGitLabCompareResponse>(
    `/projects/${encodeURIComponent(projectIdOrPath)}/repository/compare?from=${encodeURIComponent(baseSha)}&to=${encodeURIComponent(headSha)}`,
    { token, baseUrl }
  );

  return (res.diffs ?? []).map((d) => ({
    filename: d.new_path,
    previousFilename: d.renamed_file ? d.old_path : undefined,
    status: d.new_file
      ? "added"
      : d.deleted_file
        ? "removed"
        : d.renamed_file
          ? "renamed"
          : "modified",
    additions: 0,
    deletions: 0,
  }));
}
