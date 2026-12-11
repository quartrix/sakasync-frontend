import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../config";
import { CloseIcon, MenuIcon } from "../components/Icons";
import {
  Activity,
  CalendarCheck,
  FileBarChart,
  LayoutDashboard,
  Megaphone,
  Package,
  ScrollText,
  Settings,
  Tractor,
  UserCheck,
} from "lucide-react";

// Sample summary shown ONLY when VITE_USE_SAMPLE_DATA=true
const SAMPLE_SUMMARY = {
  adminName: "Ana Reyes",
  badges: { farmers: 6, reservations: 4, pools: 3 },
};

const NAV = [
  {
    group: "Workspace",
    items: [
      { label: "Overview", to: "/admin/dashboard", icon: LayoutDashboard },
      {
        label: "Farmer accounts",
        to: "/admin/verifications",
        icon: UserCheck,
        badge: "farmers",
      },
      { label: "Equipment", to: "/admin/equipment", icon: Tractor },
      {
        label: "Reservations",
        to: "/admin/reservations",
        icon: CalendarCheck,
        badge: "reservations",
      },
      {
        label: "Pool requests",
        to: "/admin/pools",
        badge: "pools",
        icon: Package,
      },
      { label: "Announcements", to: "/admin/announcements", icon: Megaphone },
    ],
  },
  {
    group: "Insights",
    items: [
      { label: "Monitoring", to: "/admin/monitoring", icon: Activity },
      { label: "Reports", to: "/admin/reports", icon: FileBarChart },
      { label: "Audit log", to: "/admin/audit-log", icon: ScrollText },
    ],
  },
  {
    group: "Management",
    items: [
      { label: "Administration", to: "/admin/administration", icon: Settings },
    ],
  },
];

const ALL_ITEMS = NAV.flatMap((section) => section.items);

function SidebarContent({ summary, onLogout }) {
  const badges = summary?.badges || {};

  return (
    <div className="flex h-full flex-col">
      <div className="px-6 pb-2 pt-6 text-[22px] font-bold tracking-[-0.03em]">
        SakaSync
      </div>

      <nav
        className="flex-1 overflow-y-auto px-3 pb-4"
        aria-label="Admin navigation"
      >
        {NAV.map((section) => (
          <div key={section.group} className="mt-5">
            <p className="px-3 pb-2 text-[10px] font-medium uppercase tracking-wide text-neutral-500">
              {section.group}
            </p>
            {section.items.map((item) => {
              // [BACKEND -> FRONTEND] Badge counts come from the backend summary
              const count = item.badge ? Number(badges[item.badge]) || 0 : 0;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm transition ${
                      isActive
                        ? "bg-[#eef0ec] font-semibold text-neutral-900"
                        : "text-neutral-700 hover:bg-[#f4f4f2]"
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon && (
                      <item.icon
                        className="h-4 w-4 shrink-0 text-neutral-500"
                        aria-hidden="true"
                      />
                    )}
                    {item.label}
                  </span>
                  {count > 0 && (
                    <span className="text-xs text-neutral-500 tabular-nums">
                      {count}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Signed-in admin (no cooperative: registration does not collect one) */}
      <div className="border-t border-neutral-200 px-6 py-4">
        <p className="text-sm font-semibold text-neutral-900">
          {summary?.adminName || "Administrator"}
        </p>
        <p className="text-[11px] text-neutral-500">Administrator</p>
        <button
          type="button"
          onClick={onLogout}
          className="mt-3 text-xs font-medium text-neutral-900 underline underline-offset-2 hover:text-neutral-600 cursor-pointer"
        >
          Log out
        </button>
      </div>
    </div>
  );
}

export default function AdminShell({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getAdminSummary)
  onLoadSummary,
  // [FRONTEND -> BACKEND] Callback from apiClient.js (logoutUser)
  onLogout,
}) {
  const navigate = useNavigate();
  const location = useLocation();

  // [BACKEND -> FRONTEND] { adminName, badges: { farmers, reservations, pools } }
  const [summary, setSummary] = useState(
    USE_SAMPLE_DATA ? SAMPLE_SUMMARY : null,
  );
  const [menuOpen, setMenuOpen] = useState(false);

  // [FRONTEND <-> BACKEND] Fetch the admin's name and the sidebar badge counts
  useEffect(() => {
    if (!onLoadSummary || USE_SAMPLE_DATA) return;

    let cancelled = false;

    // PROVISIONAL: confirm field names with backend teammate.
    // If this fails the sidebar still works, just without name and badges.
    onLoadSummary()
      .then((data) => {
        if (!cancelled && data) setSummary(data);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [onLoadSummary]);

  // Close the drawer when the page changes, and on Escape
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const handleLogout = async () => {
    try {
      // [FRONTEND -> BACKEND] POST /api/auth/logout
      if (!USE_SAMPLE_DATA) await onLogout?.();
    } finally {
      localStorage.removeItem("token");
      navigate("/login?role=admin");
    }
  };

  const crumbOverrides = [
    ["/admin/verifications/", "Registry review"],
    ["/admin/equipment/new", "Add equipment"],
    ["/admin/equipment/", "Edit equipment"],
    ["/admin/reservations/", "Review reservation"],
    ["/admin/monitoring", "Operations monitor"],
  ];
  const override = crumbOverrides.find(([prefix]) =>
    location.pathname.startsWith(prefix),
  );
  const current = override
    ? { label: override[1] }
    : ALL_ITEMS.find((item) => location.pathname.startsWith(item.to));

  return (
    <div className="min-h-dvh bg-[#f7f8f6] text-[#080808] md:flex">
      {/* Desktop sidebar */}
      <aside className="hidden border-r border-neutral-200 bg-white md:sticky md:top-0 md:block md:h-dvh md:w-60 md:shrink-0">
        <SidebarContent summary={summary} onLogout={handleLogout} />
      </aside>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMenuOpen(false)}
          />
          <div className="relative h-full w-64 bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-4 flex h-8 w-8 items-center justify-center text-neutral-700 cursor-pointer"
            >
              <CloseIcon />
            </button>
            <SidebarContent summary={summary} onLogout={handleLogout} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-neutral-200 bg-white px-5 md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className="flex h-8 w-8 items-center justify-center text-neutral-900 cursor-pointer md:hidden"
            >
              <MenuIcon />
            </button>
            <p className="text-xs text-neutral-600">
              Administrator{current ? ` / ${current.label}` : ""}
            </p>
          </div>
          <p className="hidden text-[11px] text-neutral-500 sm:block">
            Administrator workspace
          </p>
        </header>

        <main className="flex-1">
          <Outlet context={{ summary, onLogout: handleLogout }} />
        </main>
      </div>
    </div>
  );
}
