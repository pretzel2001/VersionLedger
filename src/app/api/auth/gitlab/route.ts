import { NextResponse } from "next/server";
import {
  createOAuthStateToken,
  OAUTH_STATE_COOKIE_NAME,
} from "@/lib/auth/session";
import { normalizeGitLabBaseUrl } from "@/lib/gitlab/client";

export async function GET() {
  const clientId = process.env.AUTH_GITLAB_ID?.trim();
  const clientSecret = process.env.AUTH_GITLAB_SECRET?.trim();
  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const baseUrl = normalizeGitLabBaseUrl();

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${appUrl}/login?error=gitlab_oauth_not_configured`
    );
  }

  const { nonce, cookieValue } = createOAuthStateToken("login");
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
