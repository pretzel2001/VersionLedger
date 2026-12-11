"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BrandIcon,
  HistoryIcon,
  IntegrationsIcon,
  OverviewIcon,
  RepoIcon,
  SnapshotIcon,
} from "../shared/Icons";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", Icon: OverviewIcon },
  { href: "/repositories", label: "Repositories", Icon: RepoIcon },
  { href: "/documentation", label: "Snapshots", Icon: SnapshotIcon },
  { href: "/history", label: "History & Diff", Icon: HistoryIcon },
  { href: "/settings/integrations", label: "Integrations", Icon: IntegrationsIcon },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="vl-sidebar">
      <div>
        <div className="vl-brand">
          <BrandIcon size={18} style={{ color: "var(--accent)" }} />
          <span>VersionLedger</span>
        </div>
      </div>

      <nav className="vl-nav" aria-label="Main navigation">
        {NAV_ITEMS.map(({ href, label, Icon }) => {
          const isActive =
            pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={isActive ? "active" : undefined}
            >
              <Icon size={16} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
