import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireWorkspaceAccess } from "@/lib/auth/permissions";
import {
  createOrResumeUserSession,
  OAUTH_STATE_COOKIE_NAME,
  requireSession,
  SESSION_COOKIE_NAME,
  verifyOAuthStateToken,
} from "@/lib/auth/session";
import {
  createAuditLog,
  upsertIntegration,
} from "@/lib/db/queries/workspace-queries";
import { gitlabFetchJson, normalizeGitLabBaseUrl } from "@/lib/gitlab/client";
import { encryptSecret } from "@/lib/security/encryption";

export async function GET(request: Request) {
  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const baseUrl = normalizeGitLabBaseUrl();
  const cookieStore = await cookies();
  const stateCookie = cookieStore.get(OAUTH_STATE_COOKIE_NAME)?.value;

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const mode = verifyOAuthStateToken(stateCookie, state);
  const clientId = process.env.AUTH_GITLAB_ID?.trim();
  const clientSecret = process.env.AUTH_GITLAB_SECRET?.trim();

  if (!code || !mode || !clientId || !clientSecret) {
    const dest = mode === "connect" ? "/settings/integrations" : "/login";
    return NextResponse.redirect(`${appUrl}${dest}?error=gitlab_oauth_failed`);
  }

  try {
    const tokenRes = await fetch(`${baseUrl}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: `${appUrl}/api/gitlab/callback`,
      }),
    });

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
    };

    if (!tokenJson.access_token) {
      const dest = mode === "connect" ? "/settings/integrations" : "/login";
      return NextResponse.redirect(`${appUrl}${dest}?error=gitlab_oauth_failed`);
    }

    const viewer = await gitlabFetchJson<{
      id: number;
      username: string;
      name: string | null;
      email: string | null;
    }>("/user", {
      token: tokenJson.access_token,
      baseUrl,
    });

    let accessCiphertext: string;
    let refreshCiphertext: string | null = null;
    try {
      accessCiphertext = encryptSecret(tokenJson.access_token);
      if (tokenJson.refresh_token) {
        refreshCiphertext = encryptSecret(tokenJson.refresh_token);
      }
    } catch {
      const dest = mode === "connect" ? "/settings/integrations" : "/login";
      return NextResponse.redirect(`${appUrl}${dest}?error=missing_encryption_key`);
    }

    const expiresAt = tokenJson.expires_in
      ? new Date(Date.now() + tokenJson.expires_in * 1000)
      : null;

    if (mode === "login") {
      const resolvedEmail =
        viewer.email ?? `${viewer.username}@users.noreply.gitlab.com`;
      const { session, token: sessionToken } = await createOrResumeUserSession({
        email: resolvedEmail,
        displayName: viewer.name ?? viewer.username,
        authProviderSubject: `gitlab:${viewer.id}`,
      });

      const integration = await upsertIntegration({
        workspaceId: session.workspaceId,
        connectedBy: session.userId,
        provider: "gitlab",
        baseUrl,
        providerAccountId: String(viewer.id),
        accountLabel: viewer.username,
        accessTokenCiphertext: accessCiphertext,
        refreshTokenCiphertext: refreshCiphertext,
        tokenExpiresAt: expiresAt,
        scopes: tokenJson.scope ? tokenJson.scope.split(" ") : [],
        status: "active",
      });

      await createAuditLog({
        workspaceId: session.workspaceId,
        actorUserId: session.userId,
        action: "auth.gitlab_oauth_login",
        entityType: "integration",
        entityId: integration.id,
        details: { accountLabel: viewer.username, baseUrl },
      });

      const response = NextResponse.redirect(`${appUrl}/dashboard`);
      response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
      });
      response.cookies.delete(OAUTH_STATE_COOKIE_NAME);
      return response;
    }

    const session = await requireSession();
    await requireWorkspaceAccess(session.userId, session.workspaceId);

    const integration = await upsertIntegration({
      workspaceId: session.workspaceId,
      connectedBy: session.userId,
      provider: "gitlab",
      baseUrl,
      providerAccountId: String(viewer.id),
      accountLabel: viewer.username,
      accessTokenCiphertext: accessCiphertext,
      refreshTokenCiphertext: refreshCiphertext,
      tokenExpiresAt: expiresAt,
      scopes: tokenJson.scope ? tokenJson.scope.split(" ") : [],
      status: "active",
    });

    await createAuditLog({
      workspaceId: session.workspaceId,
      actorUserId: session.userId,
      action: "integration.gitlab_oauth_connected",
      entityType: "integration",
      entityId: integration.id,
      details: { accountLabel: viewer.username, baseUrl },
    });

    const response = NextResponse.redirect(
      `${appUrl}/settings/integrations?connected=gitlab`
    );
    response.cookies.delete(OAUTH_STATE_COOKIE_NAME);
    return response;
  } catch {
    const dest = mode === "connect" ? "/settings/integrations" : "/login";
    return NextResponse.redirect(`${appUrl}${dest}?error=gitlab_oauth_failed`);
  }
}
