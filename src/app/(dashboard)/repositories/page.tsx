import { RepositoryCard } from "@/components/repositories/RepositoryCard";
import { RepositorySelector } from "@/components/repositories/RepositorySelector";
import { EmptyState } from "@/components/shared/EmptyState";
import { requireSession } from "@/lib/auth/session";
import { listRepositoriesByWorkspace } from "@/lib/db/queries/repository-queries";

export default async function RepositoriesPage() {
  const session = await requireSession();
  const repositories = await listRepositoriesByWorkspace(session.workspaceId);

  return (
    <div className="vl-stack">
      <div>
        <h1 className="vl-h1">Repositories</h1>
        <p className="vl-muted">
          Register GitHub repositories in your workspace and trigger commit-pinned analysis.
        </p>
      </div>

      <RepositorySelector
        connectedRepos={repositories.map((repo) => ({
          id: repo.id,
          provider: repo.provider,
          externalRepositoryId: repo.externalRepositoryId,
          fullPath: repo.fullPath,
        }))}
      />

      {repositories.length === 0 ? (
        <EmptyState
          title="No repositories connected"
          description="Use the form above to add a GitHub owner/repository or load from a connected GitHub token."
        />
      ) : (
        <div className="vl-grid-2">
          {repositories.map((repo) => (
            <RepositoryCard key={repo.id} repo={repo} />
          ))}
        </div>
      )}
    </div>
  );
}
