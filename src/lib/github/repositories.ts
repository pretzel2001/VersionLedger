import "server-only";

import { githubFetchJson } from "./client";

export interface GitHubRepoSummary {
  id: number;
  name: string;
  fullName: string;
  ownerName: string;
  description: string | null;
  defaultBranch: string;
  isPrivate: boolean;
  htmlUrl: string;
}

interface RawGitHubRepo {
  id: number;
  name: string;
  full_name: string;
  owner: { login: string };
  description: string | null;
  default_branch: string;
  private: boolean;
  html_url: string;
}

function mapRepo(raw: RawGitHubRepo): GitHubRepoSummary {
  return {
    id: raw.id,
    name: raw.name,
    fullName: raw.full_name,
    ownerName: raw.owner.login,
    description: raw.description,
    defaultBranch: raw.default_branch ?? "main",
    isPrivate: raw.private,
    htmlUrl: raw.html_url,
  };
}

export async function listAccessibleGitHubRepositories(
  token: string,
  perPage = 50
): Promise<GitHubRepoSummary[]> {
  const repos = await githubFetchJson<RawGitHubRepo[]>(
    `/user/repos?visibility=all&affiliation=owner,collaborator,organization_member&sort=updated&per_page=${perPage}`,
    { token }
  );
  return repos.map(mapRepo);
}

export async function fetchGitHubRepository(
  owner: string,
  repo: string,
  token?: string | null
): Promise<GitHubRepoSummary> {
  const raw = await githubFetchJson<RawGitHubRepo>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    { token }
  );
  return mapRepo(raw);
}
