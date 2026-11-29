"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "./client-api";

const icon = (children: React.ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    {children}
  </svg>
);

const ICONS = {
  dashboard: icon(
    <>
      <rect x="3" y="3" width="7" height="8" rx="2" />
      <rect x="14" y="3" width="7" height="5" rx="2" />
      <rect x="14" y="11" width="7" height="10" rx="2" />
      <rect x="3" y="15" width="7" height="6" rx="2" />
    </>,
  ),
  events: icon(
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </>,
  ),
  surveys: icon(
    <>
      <path d="M8 5h12M8 12h12M8 19h12" />
      <path d="M3 5h.01M3 12h.01M3 19h.01" strokeWidth="3" strokeLinecap="round" />
    </>,
  ),
  reports: icon(
    <>
      <path d="M4 19V5M4 19h17" />
      <rect x="7" y="11" width="3" height="5" rx="1" />
      <rect x="13" y="7" width="3" height="9" rx="1" />
      <rect x="19" y="3" width="2" height="13" rx="1" />
    </>,
  ),
  users: icon(
    <>
      <circle cx="9" cy="8" r="4" />
      <path d="M2 21a7 7 0 0 1 14 0M17 4a4 4 0 0 1 0 8M18 15a6 6 0 0 1 4 6" />
    </>,
  ),
  kiosk: icon(
    <>
      <rect x="6" y="2" width="12" height="20" rx="2.5" />
      <path d="M10 5h4M10 18h4" />
    </>,
  ),
  registration: icon(
    <>
      <path d="M4 3h16v18H4z" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </>,
  ),
};

const ROLE_LABEL = {
  super_admin: "Super Admin",
  event_manager: "Event Manager",
  report_viewer: "Report Viewer",
} as const;

type Role = keyof typeof ROLE_LABEL;

type MenuItem = {
  href: string;
  label: string;
  icon: React.ReactNode;
  visible: boolean;
  count?: number;
};

const BREADCRUMBS: [string, string][] = [
  ["/admin/events", "จัดการ Events"],
  ["/admin/surveys", "แบบสอบถาม"],
  ["/admin/reports", "รายงานผล"],
  ["/admin/users", "ผู้ดูแลระบบ"],
];

function isActiveRoute(path: string, href: string) {
  if (href === "/admin") return path === "/admin";

  const isSurveyEditor =
    href === "/admin/surveys" && /\/admin\/events\/[^/]+\/survey/.test(path);

  return path.startsWith(href) || isSurveyEditor;
}

export function AdminSidebar({
  role,
  name,
  eventCount,
  previewSlug,
}: {
  role: Role;
  name: string;
  eventCount: number;
  previewSlug: string | null;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const menuItems: MenuItem[] = [
    {
      href: "/admin",
      label: "ภาพรวม",
      icon: ICONS.dashboard,
      visible: true,
    },
    {
      href: "/admin/events",
      label: "จัดการ Events",
      icon: ICONS.events,
      visible: true,
      count: eventCount,
    },
    {
      href: "/admin/surveys",
      label: "แบบสอบถาม",
      icon: ICONS.surveys,
      visible: role !== "report_viewer",
    },
    {
      href: "/admin/reports",
      label: "รายงานผล",
      icon: ICONS.reports,
      visible: true,
    },
    {
      href: "/admin/users",
      label: "ผู้ดูแลระบบ",
      icon: ICONS.users,
      visible: role === "super_admin",
    },
  ];

  const initials = name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  async function handleLogout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
    router.refresh();
  }

  return (
    <aside className="sidebar">
      <Link href="/admin" className="brand brand-link" aria-label="Evently ภาพรวม">
        <span className="brand-mark" aria-hidden="true">✦</span>
        <span>
          <span className="brand-name">
            event<span style={{ color: "#b8b0ff" }}>ly.</span>
          </span>
          <span className="brand-sub">EVENT &amp; SURVEY</span>
        </span>
      </Link>

      <div className="nav-label">WORKSPACE</div>
      <nav className="nav" aria-label="เมนูหลัก">
        {menuItems.filter((item) => item.visible).map((item) => {
          const active = isActiveRoute(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-btn${active ? " active" : ""}`}
              aria-label={item.label}
              title={item.label}
              aria-current={active ? "page" : undefined}
            >
              {item.icon}
              <span className="nav-text">{item.label}</span>
              {item.count ? <span className="count">{item.count}</span> : null}
            </Link>
          );
        })}
      </nav>

      {previewSlug && (
        <>
          <div className="nav-label">PORTAL PREVIEW</div>
          <nav className="nav" aria-label="ตัวอย่างหน้า Portal">
            <a
              className="nav-btn"
              href={`/e/${previewSlug}/kiosk`}
              target="_blank"
              rel="noreferrer"
              title="Kiosk UI"
            >
              {ICONS.kiosk}
              <span className="nav-text">Kiosk UI</span>
            </a>
            <a
              className="nav-btn"
              href={`/e/${previewSlug}/register`}
              target="_blank"
              rel="noreferrer"
              title="User UI"
            >
              {ICONS.registration}
              <span className="nav-text">User UI</span>
            </a>
          </nav>
        </>
      )}

      <div className="sidebar-bottom">
        <div className="side-user">
          <div className="avatar" aria-hidden="true">{initials}</div>
          <div>
            <strong>{name}</strong>
            <small>{ROLE_LABEL[role]}</small>
          </div>
          <button
            className="logout"
            onClick={handleLogout}
            aria-label="ออกจากระบบ"
            title="ออกจากระบบ"
            type="button"
          >
            ⏻
          </button>
        </div>
      </div>
    </aside>
  );
}

export function AdminTopbar({ canCreate }: { canCreate: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");

  const breadcrumb =
    BREADCRUMBS.find(([href]) => pathname.startsWith(href))?.[1] ?? "ภาพรวม";

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(`/admin/events?q=${encodeURIComponent(query)}`);
  }

  function openCreateEvent() {
    window.dispatchEvent(new Event("open-create-event"));
  }

  return (
    <header className="topbar">
      <div className="crumb">
        Workspace&nbsp; / &nbsp;<b>{breadcrumb}</b>
      </div>

      <div className="top-actions">
        <form className="search" role="search" onSubmit={handleSearch}>
          <span className="search-icon" aria-hidden="true">⌕</span>
          <input
            placeholder="ค้นหา Event..."
            aria-label="ค้นหา Event"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </form>

        {canCreate && (
          <button className="primary-btn" onClick={openCreateEvent} type="button">
            <span style={{ fontSize: 16 }} aria-hidden="true">＋</span>
            สร้าง Event
          </button>
        )}
      </div>
    </header>
  );
}

export function OpenCreateButton({
  className = "primary-btn",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      className={className}
      onClick={() => window.dispatchEvent(new Event("open-create-event"))}
      type="button"
    >
      {children}
    </button>
  );
}
