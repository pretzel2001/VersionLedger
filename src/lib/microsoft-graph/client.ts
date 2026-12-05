import "server-only";

import { ExternalServiceError } from "../shared/errors";

const GRAPH_API_BASE = "https://graph.microsoft.com/v1.0";

export async function graphFetchJson<T>(
  path: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch(`${GRAPH_API_BASE}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new ExternalServiceError(
        `Microsoft Graph ${res.status} on ${path}: ${body.slice(0, 200)}`,
        res.status === 401 || res.status === 403 ? res.status : 502
      );
    }

    return (await res.json()) as T;
  } catch (error) {
    if (error instanceof ExternalServiceError) throw error;
    throw new ExternalServiceError(
      `Microsoft Graph request failed: ${error instanceof Error ? error.message : "unknown"}`
    );
  } finally {
    clearTimeout(timer);
  }
}
