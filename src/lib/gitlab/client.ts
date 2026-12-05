import "server-only";

import { GITHUB_TIMEOUT_MS } from "../shared/constants";
import { ExternalServiceError } from "../shared/errors";

export const DEFAULT_GITLAB_BASE_URL = "https://gitlab.com";

export interface GitLabRequestOptions {
  token?: string | null;
  baseUrl?: string | null;
  timeoutMs?: number;
}

export function normalizeGitLabBaseUrl(baseUrl?: string | null): string {
  const raw = baseUrl?.trim() || process.env.GITLAB_BASE_URL?.trim() || DEFAULT_GITLAB_BASE_URL;
  return raw.replace(/\/+$/, "");
}

async function gitlabFetchRaw(
  path: string,
  options: GitLabRequestOptions = {}
): Promise<Response> {
  const token = options.token ?? process.env.GITLAB_TOKEN?.trim() ?? null;
  const base = normalizeGitLabBaseUrl(options.baseUrl);
  const timeoutMs = options.timeoutMs ?? GITHUB_TIMEOUT_MS;
  const url = path.startsWith("http") ? path : `${base}/api/v4${path}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "VersionLedger-MVP/0.1",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let attempt = 0;
  const maxAttempts = 2;

  while (attempt <= maxAttempts) {
    attempt += 1;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        headers,
        signal: controller.signal,
        cache: "no-store",
      });

      if (
        (response.status === 429 || response.status >= 500) &&
        attempt <= maxAttempts
      ) {
        const retryAfter = Number(response.headers.get("retry-after") ?? "1");
        const delayMs = Math.min(Math.max(retryAfter, 1), 3) * 1000;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        throw new ExternalServiceError(
          `GitLab API ${response.status} on ${path}: ${text.slice(0, 200)}`,
          response.status === 404 ? 404 : 502
        );
      }

      return response;
    } catch (error) {
      if (error instanceof ExternalServiceError) throw error;
      if (attempt > maxAttempts) {
        throw new ExternalServiceError(
          `GitLab request failed for ${path}: ${error instanceof Error ? error.message : "unknown error"}`
        );
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw new ExternalServiceError(`GitLab request exhausted retries for ${path}`);
}

export async function gitlabFetchJson<T>(
  path: string,
  options: GitLabRequestOptions = {}
): Promise<T> {
  const response = await gitlabFetchRaw(path, options);
  return (await response.json()) as T;
}

export async function gitlabFetchText(
  path: string,
  options: GitLabRequestOptions = {}
): Promise<string> {
  const response = await gitlabFetchRaw(path, options);
  return response.text();
}
