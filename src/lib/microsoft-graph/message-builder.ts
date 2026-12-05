function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildTeamsSnapshotMessage(input: {
  repositoryFullName: string;
  versionLabel: string;
  commitSha: string;
  snapshotUrl: string;
  verificationSummary: Record<string, unknown>;
}) {
  const passed = Number(input.verificationSummary.passed ?? 0);
  const failed = Number(input.verificationSummary.failed ?? 0);
  const notRun = Number(input.verificationSummary.not_run ?? 0);

  return {
    body: {
      contentType: "html" as const,
      content: [
        `<strong>VersionLedger Snapshot Published</strong>: ${escapeXml(input.repositoryFullName)} (${escapeXml(input.versionLabel)})`,
        `<br/>Commit: <code>${escapeXml(input.commitSha.slice(0, 12))}</code>`,
        `<br/>Verification: ${passed} passed, ${failed} failed, ${notRun} not run`,
        `<br/><a href="${escapeXml(input.snapshotUrl)}">View Documentation Snapshot</a>`,
      ].join(""),
    },
  };
}
