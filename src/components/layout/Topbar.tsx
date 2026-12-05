"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function Topbar({
  email,
  workspaceName,
}: {
  email: string;
  workspaceName: string;
}) {
  const router = useRouter();
  const [dbBadge, setDbBadge] = useState<string>("DB: checking...");

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d: { ok?: boolean; database?: string; tableCount?: number }) => {
        if (d.ok) {
          setDbBadge(`PostgreSQL: ${d.database} (${d.tableCount} tables)`);
        } else {
          setDbBadge("PostgreSQL: disconnected");
        }
      })
      .catch(() => setDbBadge("PostgreSQL: unreachable"));
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="vl-topbar">
      <div className="vl-muted">
        Workspace: <strong style={{ color: "var(--text)" }}>{workspaceName}</strong>
      </div>
      <div className="vl-row">
        <span className="vl-badge">{dbBadge}</span>
        <span className="vl-muted">{email}</span>
        <button type="button" onClick={handleLogout} className="vl-btn">
          Sign out
        </button>
      </div>
    </header>
  );
}
