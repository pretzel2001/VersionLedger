"use client";

import {
  OAuthProviderIntegration,
  type OAuthAccountRow,
} from "./OAuthProviderIntegration";

const GITLAB_ERRORS: Record<string, string> = {
  gitlab_oauth_not_configured:
    "AUTH_GITLAB_ID / AUTH_GITLAB_SECRET are not set in .env.local. Add them and restart the dev server.",
  missing_encryption_key:
    "SECRET_ENCRYPTION_KEY is missing in .env.local. Set a strong secret key and restart the dev server before connecting.",
  gitlab_oauth_failed:
    "GitLab OAuth connection failed. Verify your GitLab Application redirect URI is http://localhost:3000/api/gitlab/callback.",
};

export function GitLabIntegration({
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
      providerKey="gitlab"
      providerLabel="GitLab"
      connectHref="/api/gitlab/connect"
      missingEnvHint="Missing AUTH_GITLAB_ID / AUTH_GITLAB_SECRET"
      errorMessages={GITLAB_ERRORS}
      integrations={integrations}
      oauthConfigured={oauthConfigured}
      encryptionKeyConfigured={encryptionKeyConfigured}
      showInstanceColumn
    />
  );
}
