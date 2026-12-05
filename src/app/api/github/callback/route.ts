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
import { githubFetchJson } from "@/lib/github/client";
import { encryptSecret } from "@/lib/security/encryption";

export async function GET(request: Request) {
  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const cookieStore = await cookies();
  const stateCookie = cookieStore.get(OAUTH_STATE_COOKIE_NAME)?.value;

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const mode = verifyOAuthStateToken(stateCookie, state);
  const clientId = process.env.AUTH_GITHUB_ID?.trim();
  const clientSecret = process.env.AUTH_GITHUB_SECRET?.trim();

  if (!code || !mode || !clientId || !clientSecret) {
    const dest = mode === "connect" ? "/settings/integrations" : "/login";
    return NextResponse.redirect(`${appUrl}${dest}?error=github_oauth_failed`);
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: `${appUrl}/api/github/callback`,
      }),
    });

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      scope?: string;
    };

    if (!tokenJson.access_token) {
      const dest = mode === "connect" ? "/settings/integrations" : "/login";
      return NextResponse.redirect(`${appUrl}${dest}?error=github_oauth_failed`);
    }

    const viewer = await githubFetchJson<{
      id: number;
      login: string;
      name: string | null;
      email: string | null;
    }>("/user", {
      token: tokenJson.access_token,
    });

    let email = viewer.email;
    if (!email) {
      try {
        const emails = await githubFetchJson<
          Array<{ email: string; primary: boolean; verified: boolean }>
        >("/user/emails", { token: tokenJson.access_token });
        email =
          emails.find((e) => e.primary && e.verified)?.email ??
          emails.find((e) => e.verified)?.email ??
          emails[0]?.email ??
          null;
      } catch {
        email = null;
      }
    }

    let ciphertext: string;
    try {
      ciphertext = encryptSecret(tokenJson.access_token);
    } catch {
      const dest = mode === "connect" ? "/settings/integrations" : "/login";
      return NextResponse.redirect(`${appUrl}${dest}?error=missing_encryption_key`);
    }

    if (mode === "login") {
      const resolvedEmail = email ?? `${viewer.login}@users.noreply.github.com`;
      const { session, token: sessionToken } = await createOrResumeUserSession({
        email: resolvedEmail,
        displayName: viewer.name ?? viewer.login,
        authProviderSubject: `github:${viewer.id}`,
      });

      const integration = await upsertIntegration({
        workspaceId: session.workspaceId,
        connectedBy: session.userId,
        provider: "github",
        providerAccountId: String(viewer.id),
        accountLabel: viewer.login,
        accessTokenCiphertext: ciphertext,
        scopes: tokenJson.scope ? tokenJson.scope.split(",") : [],
        status: "active",
      });

      await createAuditLog({
        workspaceId: session.workspaceId,
        actorUserId: session.userId,
        action: "auth.github_oauth_login",
        entityType: "integration",
        entityId: integration.id,
        details: { accountLabel: viewer.login },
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

    // mode === "connect"
    const session = await requireSession();
    await requireWorkspaceAccess(session.userId, session.workspaceId);

    const integration = await upsertIntegration({
      workspaceId: session.workspaceId,
      connectedBy: session.userId,
      provider: "github",
      providerAccountId: String(viewer.id),
      accountLabel: viewer.login,
      accessTokenCiphertext: ciphertext,
      scopes: tokenJson.scope ? tokenJson.scope.split(",") : [],
      status: "active",
    });

    await createAuditLog({
      workspaceId: session.workspaceId,
      actorUserId: session.userId,
      action: "integration.github_oauth_connected",
      entityType: "integration",
      entityId: integration.id,
      details: { accountLabel: viewer.login },
    });

    const response = NextResponse.redirect(
      `${appUrl}/settings/integrations?connected=github`
    );
    response.cookies.delete(OAUTH_STATE_COOKIE_NAME);
    return response;
  } catch {
    const dest = mode === "connect" ? "/settings/integrations" : "/login";
    return NextResponse.redirect(`${appUrl}${dest}?error=github_oauth_failed`);
  }
}
