import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

export function DashboardShell({
  email,
  displayName,
  workspaceName,
  children,
}: {
  email: string;
  displayName?: string | null;
  workspaceName: string;
  children: React.ReactNode;
}) {
  return (
    <div className="vl-shell">
      <Sidebar />
      <div className="vl-main">
        <Topbar
          email={email}
          displayName={displayName}
          workspaceName={workspaceName}
        />
        <main className="vl-content">{children}</main>
      </div>
    </div>
  );
}
