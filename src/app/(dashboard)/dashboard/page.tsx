import Link from "next/link";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { StatsCard } from "@/components/dashboard/StatsCard";
import {
  PlayIcon,
  PlusIcon,
  RepoIcon,
  SnapshotIcon,
} from "@/components/shared/Icons";
import { requireSession } from "@/lib/auth/session";
import { listAnalysisRunsForWorkspace } from "@/lib/db/queries/analysis-queries";
import { listSnapshotsForWorkspace } from "@/lib/db/queries/documentation-queries";
import { listRepositoriesByWorkspace } from "@/lib/db/queries/repository-queries";

export default async function DashboardPage() {
  const session = await requireSession();

  const [repos, runs, snapshots] = await Promise.all([
    listRepositoriesByWorkspace(session.workspaceId),
    listAnalysisRunsForWorkspace(session.workspaceId, 10),
    listSnapshotsForWorkspace(session.workspaceId, 10),
  ]);

  const activeRepos = repos.filter((r) => r.isActive);
  const awaitingReview = runs.filter((r) => r.status === "awaiting_review").length;

  return (
    <div className="vl-stack">
      <div className="vl-row">
        <h1 className="vl-h1">Workspace Overview</h1>
        <Link href="/repositories" className="vl-btn vl-btn-primary">
          <PlusIcon size={15} />
          <span>Connect Repository</span>
        </Link>
      </div>

      <div className="vl-grid">
        <StatsCard
          label="Repositories"
          value={activeRepos.length}
          hint="Active in workspace"
          href="/repositories"
          icon={<RepoIcon size={18} />}
        />
        <StatsCard
          label="Analysis Runs"
          value={runs.length}
          hint={`${awaitingReview} awaiting review`}
          href="#recent-analysis-runs"
          icon={<PlayIcon size={18} />}
        />
        <StatsCard
          label="Published Snapshots"
          value={snapshots.length}
          hint="Immutable commit-pinned versions"
          href="/documentation"
          icon={<SnapshotIcon size={18} />}
        />
      </div>

      <RecentActivity runs={runs} />
    </div>
  );
}
