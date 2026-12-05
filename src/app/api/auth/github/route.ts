import { NextResponse } from "next/server";
import {
  createOAuthStateToken,
  OAUTH_STATE_COOKIE_NAME,
} from "@/lib/auth/session";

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
      `${appUrl}/login?error=github_oauth_not_configured&missing=${encodeURIComponent(missing)}`
    );
  }

  const { nonce, cookieValue } = createOAuthStateToken("login");
  const redirectUri = `${appUrl}/api/github/callback`;
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", "read:user user:email repo");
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
