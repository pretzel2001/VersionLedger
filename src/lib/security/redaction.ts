export function redactSensitiveText(input: string): string {
  return input
    .replace(/gh[pousr]_[A-Za-z0-9_]{10,}/g, "[REDACTED_GITHUB_TOKEN]")
    .replace(/github_pat_[A-Za-z0-9_]{10,}/g, "[REDACTED_GITHUB_PAT]")
    .replace(/Bearer\s+[A-Za-z0-9._\-+/=]+/gi, "Bearer [REDACTED]")
    .replace(
      /(postgres(?:ql)?:\/\/[^:\s]+:)([^@\s]+)(@)/gi,
      "$1[REDACTED]$3"
    )
    .replace(
      /(client_secret|access_token|refresh_token|authorization)=([^&\s]+)/gi,
      "$1=[REDACTED]"
    );
}
