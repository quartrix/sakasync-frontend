import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from "../../components/PageStates";

// Sample overview shown ONLY when VITE_USE_SAMPLE_DATA=true
const SAMPLE_OVERVIEW = {
  utilization: {
    percent: 76,
    changePercent: 8,
    items: [
      { id: "u1", name: "New Holland tractor", percent: 84 },
      { id: "u2", name: "Rice harvester", percent: 72 },
      { id: "u3", name: "Hand tractor", percent: 68 },
    ],
  },
  attention: {
    total: 13,
    items: [
      { key: "farmers", label: "Farmer verification", count: 6 },
      { key: "reservations", label: "Reservation requests", count: 4 },
      { key: "pools", label: "Pool & product requests", count: 3 },
    ],
  },
  activePool: {
    id: "p1",
    name: "Rice seed · June pool",
    unit: "kg",
    currentQuantity: 1500,
    targetQuantity: 2000,
    percent: 75,
    closesAt: "2026-06-20",
  },
};

// Where each "needs attention" row opens
const ATTENTION_LINKS = {
  farmers: "/admin/verifications",
  reservations: "/admin/reservations",
  pools: "/admin/pools",
};

const CARD = "rounded-2xl border border-neutral-200 bg-white p-6";
const LINK =
  "text-xs font-medium text-neutral-900 hover:underline underline-offset-2";

const formatNumber = (value) => Number(value).toLocaleString("en-PH");

const formatDayMonth = (date) => {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

// Bar width is clamped only so it never draws outside its track
function Bar({ percent, color = "bg-[#91f59a]" }) {
  const width = Math.min(100, Math.max(0, Number(percent) || 0));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={width}
      className="h-1.5 w-full rounded-full bg-[#e8e8e5]"
    >
      <div
        className={`h-full rounded-full ${color}`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

// Small card: title, "View →", one line of text
function LinkCard({ title, text, to, label = "View" }) {
  return (
    <div className={CARD}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold text-neutral-900">{title}</h2>
        <Link to={to} className={LINK}>
          {label} &rarr;
        </Link>
      </div>
      <p className="mt-3 text-xs text-neutral-600">{text}</p>
    </div>
  );
}

export default function AdminDashboardPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getAdminOverview)
  onLoadOverview,
}) {
  // [BACKEND -> FRONTEND] Overview numbers returned by the backend
  const [overview, setOverview] = useState(
    USE_SAMPLE_DATA ? SAMPLE_OVERVIEW : null,
  );
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadOverview) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // [FRONTEND <-> BACKEND] Fetch the dashboard overview
  useEffect(() => {
    if (!onLoadOverview || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const loadOverview = async () => {
      try {
        setIsLoading(true);
        setError("");

        const data = await onLoadOverview();

        if (!cancelled) {
          // [BACKEND -> FRONTEND]
          // Expected: { utilization: { percent, changePercent, items: [{ id, name, percent }] },
          //   attention: { total, items: [{ key, label, count }] },
          //   activePool: { id, name, unit, currentQuantity, targetQuantity, percent, closesAt } | null }
          // PROVISIONAL: confirm field names with backend teammate.
          // Every percentage, count and total is computed by the backend.
          setOverview(data || null);
        }
      } catch (err) {
        if (!cancelled)
          setError(err?.message || "Failed to load the overview.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadOverview();

    return () => {
      cancelled = true;
    };
  }, [onLoadOverview, reloadKey]);

  const utilization = overview?.utilization;
  const attention = overview?.attention;
  const pool = overview?.activePool;

  const change = Number(utilization?.changePercent);
  const hasChange = utilization?.changePercent != null && !Number.isNaN(change);

  // Today's date, for display only
  const today = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[#080808]">
          Overview
        </h1>
        <span className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-900">
          {today}
        </span>
      </div>

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner className="mb-4" />

      {isLoading && <LoadingState message="Loading overview..." />}

      {!isLoading && error && (
        <ErrorState
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      )}

      {!isLoading && !error && !overview && (
        <EmptyState
          title="No data yet"
          text="The overview will appear here once there is activity to show."
        />
      )}

      {!isLoading && !error && overview && (
        // Two equal columns that start at the same top edge. The last card in each
        // column stretches, so the bottoms line up too.
        <div className="grid items-stretch gap-6 lg:grid-cols-2">
          {/* Left column */}
          <div className="flex flex-col gap-6">
            <section className={CARD}>
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-base font-semibold text-neutral-900">
                  Equipment utilization
                </h2>
                <span className="text-xs font-semibold text-neutral-900">
                  Equipment
                </span>
              </div>

              <div className="mt-3 flex items-end justify-between gap-4">
                <p className="text-[34px] font-medium leading-none text-neutral-900">
                  {utilization?.percent != null
                    ? `${utilization.percent}%`
                    : "--"}
                </p>
                {hasChange && (
                  <p className="pb-1 text-[11px] text-neutral-600">
                    {change >= 0 ? "\u2191" : "\u2193"} {Math.abs(change)}% vs
                    last month
                  </p>
                )}
              </div>

              <ul className="mt-5 space-y-4">
                {(utilization?.items || []).map((item) => (
                  <li key={item.id}>
                    <div className="mb-1.5 flex items-center justify-between text-xs text-neutral-800">
                      <span>{item.name}</span>
                      <span className="font-semibold tabular-nums">
                        {item.percent}%
                      </span>
                    </div>
                    <Bar percent={item.percent} />
                  </li>
                ))}
                {(utilization?.items || []).length === 0 && (
                  <li className="text-xs text-neutral-500">
                    No equipment data yet.
                  </li>
                )}
              </ul>

              <p className="mt-5 text-[10px] text-neutral-500">
                Booked rental days &divide; available rental days
              </p>
            </section>

            <section className={`${CARD} flex-1`}>
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-base font-semibold text-neutral-900">
                  Needs your attention
                </h2>
                <span className="text-xs text-neutral-700">
                  {attention?.total ?? 0} pending
                </span>
              </div>

              <ul className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100">
                {(attention?.items || []).map((item) => (
                  <li key={item.key}>
                    <Link
                      to={ATTENTION_LINKS[item.key] || "/admin/dashboard"}
                      className="flex items-center justify-between gap-4 py-4 text-xs text-neutral-800 hover:text-black"
                    >
                      <span>{item.label}</span>
                      <span className="font-medium text-neutral-900">
                        {item.count} to review &rarr;
                      </span>
                    </Link>
                  </li>
                ))}
                {(attention?.items || []).length === 0 && (
                  <li className="py-4 text-xs text-neutral-500">
                    Nothing needs review.
                  </li>
                )}
              </ul>
            </section>
          </div>

          {/* Right column */}
          <div className="flex flex-col gap-6">
            <LinkCard
              title="Operations monitor"
              text="Equipment utilization and bulk purchase tracking"
              to="/admin/monitoring"
            />

            <LinkCard
              title="Reports"
              text="Overall cooperative operations and performance"
              to="/admin/reports"
            />

            <section className={`${CARD} flex-1`}>
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-base font-semibold text-neutral-900">
                  Active pooling
                </h2>
                <Link to="/admin/pools" className={LINK}>
                  View all &rarr;
                </Link>
              </div>

              {pool ? (
                <div className="mt-4">
                  <p className="text-xs font-semibold text-neutral-900">
                    {pool.name}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-xs text-neutral-700">
                    <span className="tabular-nums">
                      {formatNumber(pool.currentQuantity)} /{" "}
                      {formatNumber(pool.targetQuantity)} {pool.unit}
                    </span>
                    <span className="font-semibold text-neutral-900">
                      {pool.percent}% filled
                    </span>
                  </div>
                  <div className="mt-2">
                    <Bar percent={pool.percent} color="bg-black" />
                  </div>
                  {pool.closesAt && (
                    <p className="mt-3 text-[11px] text-neutral-500">
                      Closes {formatDayMonth(pool.closesAt)}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-4 text-xs text-neutral-500">
                  No active pools right now.
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
