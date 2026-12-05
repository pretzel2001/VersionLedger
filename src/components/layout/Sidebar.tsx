"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/repositories", label: "Repositories" },
  { href: "/documentation", label: "Snapshots" },
  { href: "/history", label: "History & Diff" },
  { href: "/settings/integrations", label: "Integrations" },
];

export function Sidebar({ workspaceName }: { workspaceName: string }) {
  const pathname = usePathname();

  return (
    <aside className="vl-sidebar">
      <div>
        <div className="vl-brand">VersionLedger</div>
        <div className="vl-brand-sub">{workspaceName}</div>
      </div>

      <nav className="vl-nav" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={isActive ? "active" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
