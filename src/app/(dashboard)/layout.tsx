import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { getSession } from "@/lib/auth/session";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <DashboardShell
      email={session.email}
      displayName={session.displayName}
      workspaceName={session.workspaceName}
    >
      {children}
    </DashboardShell>
  );
}
