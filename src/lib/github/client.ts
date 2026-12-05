import "server-only";

import { GITHUB_TIMEOUT_MS } from "../shared/constants";
import { ExternalServiceError } from "../shared/errors";

const GITHUB_API_BASE = "https://api.github.com";

export interface GitHubRequestOptions {
  token?: string | null;
  timeoutMs?: number;
}

export async function githubFetchJson<T>(
  path: string,
  options: GitHubRequestOptions = {}
): Promise<T> {
  const token = options.token ?? process.env.GITHUB_TOKEN?.trim() ?? null;
  const timeoutMs = options.timeoutMs ?? GITHUB_TIMEOUT_MS;
  const url = path.startsWith("http") ? path : `${GITHUB_API_BASE}${path}`;

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "VersionLedger-MVP/0.1",
    "X-GitHub-Api-Version": "2022-11-28",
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
          `GitHub API ${response.status} on ${path}: ${text.slice(0, 200)}`,
          response.status === 404 ? 404 : 502
        );
      }

      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof ExternalServiceError) {
        throw error;
      }
      if (attempt > maxAttempts) {
        throw new ExternalServiceError(
          `GitHub request failed for ${path}: ${error instanceof Error ? error.message : "unknown error"}`
        );
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw new ExternalServiceError(`GitHub request exhausted retries for ${path}`);
}
