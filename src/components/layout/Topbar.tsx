"use client";

import { useRouter } from "next/navigation";

export function Topbar({
  email,
  workspaceName,
}: {
  email: string;
  workspaceName: string;
}) {
  const router = useRouter();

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
        <span className="vl-muted">{email}</span>
        <button type="button" onClick={handleLogout} className="vl-btn">
          Sign out
        </button>
      </div>
    </header>
  );
}
