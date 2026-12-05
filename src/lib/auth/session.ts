import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import {
  createWorkspaceWithOwner,
  getUserById,
  getWorkspacesForUser,
  updateWorkspaceName,
  upsertUser,
} from "../db/queries/workspace-queries";
import { AppError, UnauthorizedError } from "../shared/errors";

export const SESSION_COOKIE_NAME = "vl_session";
export const OAUTH_STATE_COOKIE_NAME = "vl_oauth_state";

export interface SessionData {
  userId: string;
  email: string;
  displayName: string | null;
  workspaceId: string;
  workspaceName: string;
  role: string;
}

interface CookiePayload {
  userId: string;
  workspaceId: string;
  exp: number;
}

interface OAuthStatePayload {
  nonce: string;
  mode: "login" | "connect";
  exp: number;
}

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret) {
    throw new AppError(
      "AUTH_SECRET is not configured in .env.local",
      500,
      "MISSING_AUTH_SECRET"
    );
  }
  return secret;
}

function signPayload(payloadB64: string): string {
  return createHmac("sha256", getAuthSecret())
    .update(payloadB64)
    .digest("base64url");
}

function encodeSigned<T extends object>(payload: T): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${signPayload(body)}`;
}

function decodeSigned<T>(token: string): T | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;

  const expected = signPayload(body);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function encodeSessionToken(payload: CookiePayload): string {
  return encodeSigned(payload);
}

export function decodeSessionToken(token: string): CookiePayload | null {
  const parsed = decodeSigned<CookiePayload>(token);
  if (!parsed || !parsed.userId || !parsed.workspaceId || !parsed.exp) return null;
  if (Date.now() > parsed.exp) return null;
  return parsed;
}

export function createOAuthStateToken(mode: "login" | "connect"): {
  nonce: string;
  cookieValue: string;
} {
  const nonce = randomBytes(16).toString("hex");
  const cookieValue = encodeSigned<OAuthStatePayload>({
    nonce,
    mode,
    exp: Date.now() + 10 * 60 * 1000,
  });
  return { nonce, cookieValue };
}

export function verifyOAuthStateToken(
  cookieValue: string | undefined,
  returnedState: string | null
): "login" | "connect" | null {
  if (!cookieValue || !returnedState) return null;
  const parsed = decodeSigned<OAuthStatePayload>(cookieValue);
  if (!parsed || Date.now() > parsed.exp) return null;
  if (parsed.nonce !== returnedState) return null;
  return parsed.mode;
}

function formatPossessiveWorkspaceName(displayName?: string | null): string {
  const trimmed = displayName?.trim();
  if (!trimmed) {
    return "Personal Workspace";
  }
  const suffix = "'s Workspace";
  const maxBaseLength = 150 - suffix.length;
  const base =
    trimmed.length > maxBaseLength
      ? trimmed.slice(0, maxBaseLength).trimEnd()
      : trimmed;
  return `${base}${suffix}`;
}

async function resolveActiveWorkspaceName(
  user: { id: string; email: string; displayName: string | null },
  active: { id: string; name: string; ownerUserId: string }
): Promise<string> {
  const trimmedDisplay = user.displayName?.trim();
  if (active.ownerUserId !== user.id || !trimmedDisplay) {
    return active.name;
  }

  const desiredName = formatPossessiveWorkspaceName(trimmedDisplay);
  const legacyDisplayName = `${trimmedDisplay} Workspace`;
  const emailPrefix = user.email.split("@")[0]?.trim();
  const legacyEmailName = emailPrefix ? `${emailPrefix} Workspace` : null;

  if (
    active.name !== desiredName &&
    (active.name === legacyDisplayName ||
      (legacyEmailName !== null && active.name === legacyEmailName))
  ) {
    await updateWorkspaceName(active.id, desiredName);
    return desiredName;
  }

  return active.name;
}

export async function createOrResumeUserSession(input: {
  email: string;
  displayName?: string | null;
  authProviderSubject?: string | null;
}): Promise<{ session: SessionData; token: string }> {
  const user = await upsertUser({
    email: input.email,
    displayName: input.displayName ?? input.email.split("@")[0],
    authProviderSubject: input.authProviderSubject ?? null,
  });

  let workspaces = await getWorkspacesForUser(user.id);
  if (workspaces.length === 0) {
    const created = await createWorkspaceWithOwner({
      name: formatPossessiveWorkspaceName(user.displayName),
      ownerUserId: user.id,
    });
    workspaces = [
      {
        id: created.id,
        name: created.name,
        ownerUserId: created.ownerUserId,
        role: "owner",
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      },
    ];
  }

  const active = workspaces[0];
  const workspaceName = await resolveActiveWorkspaceName(user, active);
  const token = encodeSessionToken({
    userId: user.id,
    workspaceId: active.id,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });

  return {
    token,
    session: {
      userId: user.id,
      email: user.email,
      displayName: user.displayName,
      workspaceId: active.id,
      workspaceName,
      role: active.role,
    },
  };
}

export async function getSession(): Promise<SessionData | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;

  const payload = decodeSessionToken(raw);
  if (!payload) return null;

  const user = await getUserById(payload.userId);
  if (!user) return null;

  const workspaces = await getWorkspacesForUser(user.id);
  const active =
    workspaces.find((w) => w.id === payload.workspaceId) ?? workspaces[0];
  if (!active) return null;

  const workspaceName = await resolveActiveWorkspaceName(user, active);

  return {
    userId: user.id,
    email: user.email,
    displayName: user.displayName,
    workspaceId: active.id,
    workspaceName,
    role: active.role,
  };
}

export async function requireSession(): Promise<SessionData> {
  const session = await getSession();
  if (!session) {
    throw new UnauthorizedError("Please sign in to continue");
  }
  return session;
}
