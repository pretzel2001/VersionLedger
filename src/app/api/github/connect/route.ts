import { NextResponse } from "next/server";
import { requireWorkspaceAccess } from "@/lib/auth/permissions";
import {
  createOAuthStateToken,
  OAUTH_STATE_COOKIE_NAME,
  requireSession,
} from "@/lib/auth/session";
import {
  createAuditLog,
  upsertIntegration,
} from "@/lib/db/queries/workspace-queries";
import { githubFetchJson } from "@/lib/github/client";
import { encryptSecret } from "@/lib/security/encryption";
import { connectGithubPatSchema } from "@/lib/security/validation";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET() {
  const clientId = process.env.AUTH_GITHUB_ID?.trim();
  const clientSecret = process.env.AUTH_GITHUB_SECRET?.trim();
  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

  if (!clientId || !clientSecret) {
    const missing = [
      !clientId ? "AUTH_GITHUB_ID" : null,
      !clientSecret ? "AUTH_GITHUB_SECRET" : null,
    ]
      .filter(Boolean)
      .join(",");
    return NextResponse.redirect(
      `${appUrl}/settings/integrations?error=github_oauth_not_configured&missing=${encodeURIComponent(missing)}`
    );
  }

  const { nonce, cookieValue } = createOAuthStateToken("connect");
  const redirectUri = `${appUrl}/api/github/callback`;
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", "repo read:user user:email");
  url.searchParams.set("state", nonce);

  const response = NextResponse.redirect(url.toString());
  response.cookies.set(OAUTH_STATE_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return response;
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    await requireWorkspaceAccess(session.userId, session.workspaceId);

    const body = connectGithubPatSchema.parse(await request.json());
    const rawToken = body.token ?? process.env.GITHUB_TOKEN?.trim() ?? null;

    let providerAccountId = "public-github";
    let accountLabel = body.accountLabel ?? "Public GitHub";
    let ciphertext: string | null = null;

    if (rawToken) {
      ciphertext = encryptSecret(rawToken);
      try {
        const viewer = await githubFetchJson<{ id: number; login: string }>(
          "/user",
          { token: rawToken }
        );
        providerAccountId = String(viewer.id);
        accountLabel = body.accountLabel ?? viewer.login;
      } catch {
        providerAccountId = `pat-${Date.now()}`;
      }
    }

    const integration = await upsertIntegration({
      workspaceId: session.workspaceId,
      connectedBy: session.userId,
      provider: "github",
      providerAccountId,
      accountLabel,
      accessTokenCiphertext: ciphertext,
      scopes: rawToken ? ["repo", "read:user"] : [],
      status: "active",
    });

    await createAuditLog({
      workspaceId: session.workspaceId,
      actorUserId: session.userId,
      action: "integration.github_connected",
      entityType: "integration",
      entityId: integration.id,
      details: { accountLabel: integration.accountLabel },
    });

    return NextResponse.json({ integration }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
