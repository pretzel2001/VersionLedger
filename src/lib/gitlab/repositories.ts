import "server-only";

import { gitlabFetchJson } from "./client";

export interface GitLabProjectSummary {
  id: string;
  name: string;
  fullPath: string;
  ownerName: string;
  description: string | null;
  defaultBranch: string;
  isPrivate: boolean;
  webUrl: string;
}

interface RawGitLabProject {
  id: number;
  name: string;
  path: string;
  path_with_namespace: string;
  namespace?: { full_path?: string; name?: string };
  description: string | null;
  default_branch: string | null;
  visibility?: string;
  web_url: string;
}

function mapProject(raw: RawGitLabProject): GitLabProjectSummary {
  const parts = raw.path_with_namespace.split("/");
  const ownerName =
    raw.namespace?.full_path ??
    (parts.length > 1 ? parts.slice(0, -1).join("/") : "gitlab");

  return {
    id: String(raw.id),
    name: raw.path ?? raw.name,
    fullPath: raw.path_with_namespace,
    ownerName,
    description: raw.description,
    defaultBranch: raw.default_branch ?? "main",
    isPrivate: raw.visibility !== "public",
    webUrl: raw.web_url,
  };
}

export async function listAccessibleGitLabProjects(
  token: string,
  baseUrl?: string | null,
  perPage = 50
): Promise<GitLabProjectSummary[]> {
  const projects = await gitlabFetchJson<RawGitLabProject[]>(
    `/projects?membership=true&simple=true&order_by=last_activity_at&per_page=${perPage}`,
    { token, baseUrl }
  );
  return projects.map(mapProject);
}

export async function fetchGitLabProject(
  projectIdOrFullPath: string,
  token?: string | null,
  baseUrl?: string | null
): Promise<GitLabProjectSummary> {
  const raw = await gitlabFetchJson<RawGitLabProject>(
    `/projects/${encodeURIComponent(projectIdOrFullPath)}`,
    { token, baseUrl }
  );
  return mapProject(raw);
}
