import Link from "next/link";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { requireSession } from "@/lib/auth/session";
import { checkDatabaseConnection } from "@/lib/db";
import { listAnalysisRunsForWorkspace } from "@/lib/db/queries/analysis-queries";
import { listSnapshotsForWorkspace } from "@/lib/db/queries/documentation-queries";
import { listRepositoriesByWorkspace } from "@/lib/db/queries/repository-queries";

export default async function DashboardPage() {
  const session = await requireSession();

  const [dbHealth, repos, runs, snapshots] = await Promise.all([
    checkDatabaseConnection(),
    listRepositoriesByWorkspace(session.workspaceId),
    listAnalysisRunsForWorkspace(session.workspaceId, 10),
    listSnapshotsForWorkspace(session.workspaceId, 10),
  ]);

  const awaitingReview = runs.filter((r) => r.status === "awaiting_review").length;

  return (
    <div className="vl-stack">
      <div className="vl-row">
        <div>
          <h1 className="vl-h1">Workspace Overview</h1>
          <p className="vl-muted">
            Connected to PostgreSQL <strong>{dbHealth.database}</strong> ({dbHealth.tableCount} tables via Drizzle ORM)
          </p>
        </div>
        <Link href="/repositories" className="vl-btn vl-btn-primary">
          Connect Repository
        </Link>
      </div>

      <div className="vl-grid">
        <StatsCard
          label="Repositories"
          value={repos.length}
          hint="Active in workspace"
        />
        <StatsCard
          label="Analysis Runs"
          value={runs.length}
          hint={`${awaitingReview} awaiting review`}
        />
        <StatsCard
          label="Published Snapshots"
          value={snapshots.length}
          hint="Immutable commit-pinned versions"
        />
      </div>

      <RecentActivity runs={runs} />
    </div>
  );
}
