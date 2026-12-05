import "server-only";

import { isSafeRepositoryPath } from "../security/validation";
import { MAX_FILE_BYTES, MAX_REPO_FILES } from "../shared/constants";
import type { RepositoryFileArtifact } from "../shared/types";
import { githubFetchJson } from "./client";

interface RawGitHubCommitResponse {
  sha: string;
  commit: {
    message: string;
    author?: {
      name?: string;
      email?: string;
      date?: string;
    };
  };
}

interface RawGitHubRefResponse {
  object: {
    sha: string;
    type: string;
  };
}

interface RawGitHubTreeResponse {
  sha: string;
  truncated: boolean;
  tree: Array<{
    path: string;
    mode: string;
    type: "blob" | "tree" | string;
    sha: string;
    size?: number;
  }>;
}

interface RawGitHubBlobResponse {
  sha: string;
  size: number;
  encoding: string;
  content: string;
}

export interface ResolvedGitHubCommit {
  sha: string;
  message: string;
  authorName: string | null;
  authorEmail: string | null;
  committedAt: Date | null;
}

function encodeGitRef(ref: string): string {
  return ref
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

export async function resolveGitHubCommit(
  owner: string,
  repo: string,
  ref: string,
  token?: string | null
): Promise<ResolvedGitHubCommit> {
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repo);
  const encodedRef = encodeGitRef(ref);

  let data: RawGitHubCommitResponse;
  try {
    data = await githubFetchJson<RawGitHubCommitResponse>(
      `/repos/${encodedOwner}/${encodedRepo}/commits/${encodedRef}`,
      { token }
    );
  } catch (err) {
    // Fallback: resolve explicit branch or tag ref first, then fetch commit by SHA
    let shaFromRef: string | null = null;
    for (const refPath of [`heads/${encodedRef}`, `tags/${encodedRef}`]) {
      try {
        const refRes = await githubFetchJson<RawGitHubRefResponse>(
          `/repos/${encodedOwner}/${encodedRepo}/git/ref/${refPath}`,
          { token }
        );
        shaFromRef = refRes.object.sha;
        break;
      } catch {
        // continue
      }
    }

    if (!shaFromRef) {
      throw err;
    }

    data = await githubFetchJson<RawGitHubCommitResponse>(
      `/repos/${encodedOwner}/${encodedRepo}/commits/${encodeURIComponent(shaFromRef)}`,
      { token }
    );
  }

  return {
    sha: data.sha,
    message: data.commit.message,
    authorName: data.commit.author?.name ?? null,
    authorEmail: data.commit.author?.email ?? null,
    committedAt: data.commit.author?.date ? new Date(data.commit.author.date) : null,
  };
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

export async function fetchBoundedRepositoryFiles(
  owner: string,
  repo: string,
  commitSha: string,
  token?: string | null
): Promise<{
  files: RepositoryFileArtifact[];
  skipped: Array<{ path: string; reason: string }>;
}> {
  const treeRes = await githubFetchJson<RawGitHubTreeResponse>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(commitSha)}?recursive=1`,
    { token }
  );

  const files: RepositoryFileArtifact[] = [];
  const skipped: Array<{ path: string; reason: string }> = [];

  for (const entry of treeRes.tree) {
    if (entry.type !== "blob") continue;

    if (!isSafeRepositoryPath(entry.path)) {
      skipped.push({ path: entry.path, reason: "Excluded secret or unsafe path" });
      continue;
    }

    if (!isCandidateSupportedFile(entry.path)) {
      continue;
    }

    if ((entry.size ?? 0) > MAX_FILE_BYTES) {
      skipped.push({ path: entry.path, reason: "Exceeds max file size limit" });
      continue;
    }

    if (files.length >= MAX_REPO_FILES) {
      skipped.push({ path: entry.path, reason: "Reached max file count limit" });
      continue;
    }

    const blob = await githubFetchJson<RawGitHubBlobResponse>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${entry.sha}`,
      { token }
    );

    const content =
      blob.encoding === "base64"
        ? Buffer.from(blob.content.replace(/\n/g, ""), "base64").toString("utf8")
        : blob.content;

    files.push({
      path: entry.path,
      sha: entry.sha,
      content,
    });
  }

  return { files, skipped };
}
