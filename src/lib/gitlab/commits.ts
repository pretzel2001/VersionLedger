import "server-only";

import { isSafeRepositoryPath } from "../security/validation";
import { MAX_FILE_BYTES, MAX_REPO_FILES } from "../shared/constants";
import type { RepositoryFileArtifact } from "../shared/types";
import { gitlabFetchJson, gitlabFetchText } from "./client";

interface RawGitLabCommit {
  id: string;
  message: string;
  author_name?: string;
  author_email?: string;
  committed_date?: string;
}

interface RawGitLabTreeEntry {
  id: string;
  name: string;
  type: "blob" | "tree" | string;
  path: string;
}

function isCandidateSupportedFile(path: string): boolean {
  const lower = path.toLowerCase();
  if (lower.includes("node_modules/") || lower.includes(".next/") || lower.includes("dist/")) {
    return false;
  }
  return (
    lower === "package.json" ||
    lower.endsWith("/package.json") ||
    lower.endsWith(".md") ||
    lower.endsWith(".sql") ||
    lower.endsWith(".ts") ||
    lower.endsWith(".tsx") ||
    lower.endsWith("openapi.json") ||
    lower.endsWith("openapi.yaml") ||
    lower.endsWith("openapi.yml") ||
    lower.endsWith("swagger.json")
  );
}

export async function resolveGitLabCommit(
  projectIdOrPath: string,
  ref: string,
  token?: string | null,
  baseUrl?: string | null
) {
  const data = await gitlabFetchJson<RawGitLabCommit>(
    `/projects/${encodeURIComponent(projectIdOrPath)}/repository/commits/${encodeURIComponent(ref)}`,
    { token, baseUrl }
  );

  return {
    sha: data.id,
    message: data.message,
    authorName: data.author_name ?? null,
    authorEmail: data.author_email ?? null,
    committedAt: data.committed_date ? new Date(data.committed_date) : null,
  };
}

export async function fetchBoundedGitLabFiles(
  projectIdOrPath: string,
  commitSha: string,
  token?: string | null,
  baseUrl?: string | null
): Promise<{
  files: RepositoryFileArtifact[];
  skipped: Array<{ path: string; reason: string }>;
}> {
  const tree = await gitlabFetchJson<RawGitLabTreeEntry[]>(
    `/projects/${encodeURIComponent(projectIdOrPath)}/repository/tree?ref=${encodeURIComponent(commitSha)}&recursive=true&per_page=100`,
    { token, baseUrl }
  );

  const files: RepositoryFileArtifact[] = [];
  const skipped: Array<{ path: string; reason: string }> = [];

  for (const entry of tree) {
    if (entry.type !== "blob") continue;

    if (!isSafeRepositoryPath(entry.path)) {
      skipped.push({ path: entry.path, reason: "Excluded secret or unsafe path" });
      continue;
    }

    if (!isCandidateSupportedFile(entry.path)) {
      continue;
    }

    if (files.length >= MAX_REPO_FILES) {
      skipped.push({ path: entry.path, reason: "Reached max file count limit" });
      continue;
    }

    const content = await gitlabFetchText(
      `/projects/${encodeURIComponent(projectIdOrPath)}/repository/files/${encodeURIComponent(entry.path)}/raw?ref=${encodeURIComponent(commitSha)}`,
      { token, baseUrl }
    );

    if (Buffer.byteLength(content, "utf8") > MAX_FILE_BYTES) {
      skipped.push({ path: entry.path, reason: "Exceeds max file size limit" });
      continue;
    }

    files.push({
      path: entry.path,
      sha: entry.id,
      content,
    });
  }

  return { files, skipped };
}
