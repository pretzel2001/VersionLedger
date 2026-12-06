"use client";

import {
  OAuthProviderIntegration,
  type OAuthAccountRow,
} from "./OAuthProviderIntegration";

const GITHUB_ERRORS: Record<string, string> = {
  github_oauth_not_configured:
    "AUTH_GITHUB_ID / AUTH_GITHUB_SECRET are not set in .env.local. Add them and restart the dev server.",
  missing_encryption_key:
    "SECRET_ENCRYPTION_KEY is missing in .env.local. Set a strong secret key and restart the dev server before connecting.",
  github_oauth_failed:
    "GitHub OAuth connection failed. Verify your OAuth App callback URL is http://localhost:3000/api/github/callback.",
};

export function GitHubIntegration({
  integrations,
  oauthConfigured,
  encryptionKeyConfigured,
}: {
  integrations: OAuthAccountRow[];
  oauthConfigured: boolean;
  encryptionKeyConfigured: boolean;
}) {
  return (
    <OAuthProviderIntegration
      providerKey="github"
      providerLabel="GitHub"
      connectHref="/api/github/connect"
      missingEnvHint="Missing AUTH_GITHUB_ID / AUTH_GITHUB_SECRET"
      errorMessages={GITHUB_ERRORS}
      integrations={integrations}
      oauthConfigured={oauthConfigured}
      encryptionKeyConfigured={encryptionKeyConfigured}
    />
  );
}
