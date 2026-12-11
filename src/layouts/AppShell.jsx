import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Bell, CalendarCheck, Compass, UserRound } from "lucide-react";
import useAccountStatus from "../hooks/useAccountStatus";
import { VerificationBanner } from "../components/VerificationNotice";

const FARMER_NAV_ITEMS = [
  {
    label: "Explore",
    to: "/farmer/equipment",
    icon: <Compass className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />,
  },
  {
    label: "Reserved",
    to: "/farmer/reservations",
    icon: <CalendarCheck className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />,
  },
  {
    label: "Updates",
    to: "/farmer/updates",
    icon: <Bell className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />,
  },
  {
    label: "Profile",
    to: "/farmer/profile",
    icon: <UserRound className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />,
  },
];

export default function AppShell() {
  const navigate = useNavigate();
  const { status, isBrowsingOnly } = useAccountStatus();

  return (
    <div className="min-h-dvh bg-white md:bg-[#f7f8f6] text-[#080808] flex flex-col">
      {/* Desktop Top Navigation (md and up) */}
      <header className="hidden md:block border-b border-neutral-200 bg-white sticky top-0 z-20">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-8">
          <button
            type="button"
            onClick={() => navigate("/farmer/equipment")}
            className="text-[20px] font-bold tracking-[-0.03em] hover:text-[#39733f] cursor-pointer"
          >
            SakaSync
          </button>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-2"
          >
            {FARMER_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
                    isActive
                      ? "bg-[#D9F8D9] text-[#1f3f25] font-semibold"
                      : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                  }`
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      {/* Active Page Content (bottom padding on mobile clears fixed bottom nav) */}
      <main className="flex-1 pb-24 md:pb-10">
        {/* Unverified farmers can browse everything; actions unlock after verification */}
        {isBrowsingOnly && status && (
          <div className="mx-auto w-full max-w-md px-5 pt-4 md:max-w-5xl md:px-8 md:pt-6">
            <VerificationBanner status={status} />
          </div>
        )}
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Bottom navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-neutral-200 bg-white/95 backdrop-blur-xs pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 py-2">
          {FARMER_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className="flex flex-col items-center justify-center gap-1 py-1 text-xs"
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-8 w-14 items-center justify-center rounded-full transition ${
                      isActive
                        ? "bg-[#D9F8D9] text-[#2E5A36]"
                        : "text-neutral-600"
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span
                    className={
                      isActive
                        ? "font-semibold text-neutral-900"
                        : "font-medium text-neutral-500"
                    }
                  >
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
