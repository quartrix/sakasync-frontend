import { Link, useOutletContext } from "react-router-dom";
import SampleBanner from "../../components/SampleBanner";

const CARD = "rounded-2xl border border-neutral-200 bg-white";

// Fixed links to the admin pages. These describe pages, not data.
const SECTIONS = [
  {
    label: "Farmer accounts",
    text: "Verify registry data and manage approvals",
    to: "/admin/verifications",
  },
  {
    label: "Equipment",
    text: "Manage rental inventory, rates and maintenance",
    to: "/admin/equipment",
  },
  {
    label: "Reservations",
    text: "Review requests and monitor automatic processing",
    to: "/admin/reservations",
  },
  {
    label: "Pool requests",
    text: "Review pools and product additions",
    to: "/admin/pools",
  },
  {
    label: "Announcements",
    text: "Send cooperative news by dashboard and SMS",
    to: "/admin/announcements",
  },
  {
    label: "Operations monitor",
    text: "Equipment utilization and bulk order status",
    to: "/admin/monitoring",
  },
  {
    label: "Reports",
    text: "View overall operational performance",
    to: "/admin/reports",
  },
  {
    label: "Audit log",
    text: "Track administrator actions and decisions",
    to: "/admin/audit-log",
  },
];

export default function AdministrationPage() {
  // [BACKEND -> FRONTEND] The admin's name comes from AdminShell, which loads it
  // from getAdminSummary. No extra request is made here.
  const { summary, onLogout } = useOutletContext() || {};

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8">
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[#080808]">
        Administration
      </h1>
      <p className="mt-1 text-xs text-neutral-600">
        Manage the SakaSync administrator workspace.
      </p>

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner className="mt-4" />

      {/* Workspace (no cooperative name: registration does not collect one) */}
      <section className={`${CARD} mt-5 p-6`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">
              Administrator workspace
            </h2>
            <p className="mt-3 text-[11px] text-neutral-500">
              Signed in as {summary?.adminName || "Administrator"} &middot;
              Administrator
            </p>
          </div>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-900 hover:bg-[#f4f4f2] transition cursor-pointer"
            >
              Log out
            </button>
          )}
        </div>
      </section>

      {/* Manage operations */}
      <section className={`${CARD} mt-5 overflow-hidden`}>
        <h2 className="px-6 pb-4 pt-6 text-base font-semibold text-neutral-900">
          Manage operations
        </h2>

        <ul className="divide-y divide-neutral-100 border-t border-neutral-100">
          {SECTIONS.map((section) => (
            <li
              key={section.to}
              className="flex items-center justify-between gap-4 px-6 py-4"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-neutral-900">
                  {section.label}
                </p>
                <p className="mt-0.5 text-xs text-neutral-600">
                  {section.text}
                </p>
              </div>
              <Link
                to={section.to}
                aria-label={`Open ${section.label}`}
                className="shrink-0 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-900 hover:bg-[#f4f4f2] transition"
              >
                Open &rarr;
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
