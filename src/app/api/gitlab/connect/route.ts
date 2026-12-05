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
import { gitlabFetchJson, normalizeGitLabBaseUrl } from "@/lib/gitlab/client";
import { encryptSecret } from "@/lib/security/encryption";
import { connectGitlabPatSchema } from "@/lib/security/validation";
import { toErrorResponse } from "@/lib/shared/errors";

export async function GET() {
  const clientId = process.env.AUTH_GITLAB_ID?.trim();
  const clientSecret = process.env.AUTH_GITLAB_SECRET?.trim();
  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const baseUrl = normalizeGitLabBaseUrl();

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${appUrl}/settings/integrations?error=gitlab_oauth_not_configured`
    );
  }

  const { nonce, cookieValue } = createOAuthStateToken("connect");
  const redirectUri = `${appUrl}/api/gitlab/callback`;
  const url = new URL(`${baseUrl}/oauth/authorize`);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "read_user read_api read_repository");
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

    const body = connectGitlabPatSchema.parse(await request.json());
    const baseUrl = normalizeGitLabBaseUrl(body.baseUrl);
    const rawToken = body.token ?? process.env.GITLAB_TOKEN?.trim() ?? null;

    let providerAccountId = "public-gitlab";
    let accountLabel = body.accountLabel ?? "Public GitLab";
    let ciphertext: string | null = null;

    if (rawToken) {
      ciphertext = encryptSecret(rawToken);
      try {
        const viewer = await gitlabFetchJson<{ id: number; username: string }>(
          "/user",
          { token: rawToken, baseUrl }
        );
        providerAccountId = String(viewer.id);
        accountLabel = body.accountLabel ?? viewer.username;
      } catch {
        providerAccountId = `pat-${Date.now()}`;
      }
    }

    const integration = await upsertIntegration({
      workspaceId: session.workspaceId,
      connectedBy: session.userId,
      provider: "gitlab",
      baseUrl,
      providerAccountId,
      accountLabel,
      accessTokenCiphertext: ciphertext,
      scopes: rawToken ? ["read_api", "read_repository", "read_user"] : [],
      status: "active",
    });

    await createAuditLog({
      workspaceId: session.workspaceId,
      actorUserId: session.userId,
      action: "integration.gitlab_connected",
      entityType: "integration",
      entityId: integration.id,
      details: { accountLabel: integration.accountLabel, baseUrl },
    });

    return NextResponse.json({ integration }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
