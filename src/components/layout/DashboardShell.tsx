import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

export function DashboardShell({
  email,
  workspaceName,
  children,
}: {
  email: string;
  workspaceName: string;
  children: React.ReactNode;
}) {
  return (
    <div className="vl-shell">
      <Sidebar />
      <div className="vl-main">
        <Topbar email={email} workspaceName={workspaceName} />
        <main className="vl-content">{children}</main>
      </div>
    </div>
  );
}
