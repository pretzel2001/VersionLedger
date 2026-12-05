import { GitHubIntegration } from "@/components/integrations/GitHubIntegration";
import { GitLabIntegration } from "@/components/integrations/GitLabIntegration";
import { TeamsIntegration } from "@/components/integrations/TeamsIntegration";
import { requireSession } from "@/lib/auth/session";
import { listRepositoriesByWorkspace } from "@/lib/db/queries/repository-queries";
import { listTeamsMappingsForWorkspace } from "@/lib/db/queries/verification-queries";
import {
  listAuditLogsForWorkspace,
  listSafeIntegrationsForWorkspace,
} from "@/lib/db/queries/workspace-queries";

export default async function IntegrationsSettingsPage() {
  const session = await requireSession();
  const [integrations, repositories, mappings, auditLogs] = await Promise.all([
    listSafeIntegrationsForWorkspace(session.workspaceId),
    listRepositoriesByWorkspace(session.workspaceId),
    listTeamsMappingsForWorkspace(session.workspaceId),
    listAuditLogsForWorkspace(session.workspaceId, 15),
  ]);

  const encryptionKeyConfigured = Boolean(
    process.env.SECRET_ENCRYPTION_KEY?.trim()
  );

  const githubIntegrations = integrations
    .filter((i) => i.provider === "github")
    .map((i) => ({
      id: i.id,
      accountLabel: i.accountLabel,
      status: i.status,
      updatedAt: i.updatedAt.toISOString(),
    }));

  const gitlabIntegrations = integrations
    .filter((i) => i.provider === "gitlab")
    .map((i) => ({
      id: i.id,
      accountLabel: i.accountLabel,
      baseUrl: i.baseUrl,
      status: i.status,
      updatedAt: i.updatedAt.toISOString(),
    }));

  const teamsIntegrations = integrations
    .filter((i) => i.provider === "microsoft")
    .map((i) => ({
      id: i.id,
      accountLabel: i.accountLabel,
      status: i.status,
    }));

  return (
    <div className="vl-stack">
      <div>
        <h1 className="vl-h1">Integrations & Audit Log</h1>
        <p className="vl-muted">
          Tokens are encrypted at rest with AES-256-GCM and never returned to the browser.
        </p>
      </div>

      <GitHubIntegration
        integrations={githubIntegrations}
        oauthConfigured={Boolean(
          process.env.AUTH_GITHUB_ID?.trim() &&
            process.env.AUTH_GITHUB_SECRET?.trim()
        )}
        encryptionKeyConfigured={encryptionKeyConfigured}
      />

      <GitLabIntegration
        integrations={gitlabIntegrations}
        oauthConfigured={Boolean(
          process.env.AUTH_GITLAB_ID?.trim() &&
            process.env.AUTH_GITLAB_SECRET?.trim()
        )}
        encryptionKeyConfigured={encryptionKeyConfigured}
      />

      <TeamsIntegration
        repositories={repositories.map((r) => ({
          id: r.id,
          ownerName: r.ownerName,
          repositoryName: r.repositoryName,
        }))}
        integrations={teamsIntegrations}
        mappings={mappings}
      />

      <div className="vl-card">
        <h2 className="vl-h2">Recent Workspace Audit Events ({auditLogs.length})</h2>
        {auditLogs.length === 0 ? (
          <p className="vl-muted">No audit events recorded yet.</p>
        ) : (
          <table className="vl-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>Entity</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td>
                    <code>{log.action}</code>
                  </td>
                  <td className="vl-muted">
                    {log.entityType} {log.entityId ? `(${log.entityId.slice(0, 8)})` : ""}
                  </td>
                  <td className="vl-muted">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
