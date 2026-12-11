import { useEffect, useState } from "react";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import StatusBadge from "../../components/StatusBadge";
import DataTable from "../../components/DataTable";
import ProgressBar from "../../components/ProgressBar";
import { LoadingState, ErrorState } from "../../components/PageStates";

// Sample data shown ONLY when VITE_USE_SAMPLE_DATA=true.
// Every number and label here is fake preview text.
const SAMPLE_DATA = {
  periods: [
    { key: "this-month", label: "This month" },
    { key: "last-month", label: "Last month" },
  ],
  period: "this-month",
  utilization: {
    percent: 76,
    changePercent: 8,
    items: [
      { id: "u1", name: "New Holland tractor", percent: 84 },
      { id: "u2", name: "Rice harvester", percent: 72 },
      { id: "u3", name: "Hand tractor", percent: 68 },
    ],
  },
  availability: { totalUnits: 24, available: 18, rented: 4, maintenance: 2 },
  pools: {
    activeCount: 8,
    total: 8,
    page: 1,
    totalPages: 1,
    items: [
      {
        id: "b1",
        name: "Rice seed \u00b7 June",
        orderCode: "BP-0062",
        statusLabel: "Collecting",
        quantityLabel: "1,500 / 2,000 kg",
        quantityNote: "24 participants",
        timelineLabel: "Closes 20 Dec",
        timelineNote: "75% filled",
        steps: [],
      },
      {
        id: "b2",
        name: "Fertilizer \u00b7 May",
        orderCode: "BP-0058",
        statusLabel: "In transit",
        quantityLabel: "100 bags",
        quantityNote: "",
        timelineLabel: "ETA 18 Jun",
        timelineNote: "",
        steps: [
          { label: "Ordered", done: true },
          { label: "Dispatched", done: true },
          { label: "Delivery", done: false },
        ],
      },
      {
        id: "b3",
        name: "Corn seed \u00b7 June",
        orderCode: "BP-0060",
        statusLabel: "Ordered",
        quantityLabel: "",
        quantityNote: "",
        timelineLabel: "",
        timelineNote: "",
        steps: [],
      },
    ],
  },
};

const EMPTY_DATA = {
  periods: [],
  period: "",
  utilization: null,
  availability: null,
  pools: { items: [], activeCount: 0, total: 0, page: 1, totalPages: 1 },
};

const CARD = "rounded-2xl border border-neutral-200 bg-white";

// Jump to a section on this page
const scrollTo = (id) =>
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: "smooth", block: "start" });

export default function MonitoringPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getAdminMonitoring)
  onLoadMonitoring,
}) {
  const [period, setPeriod] = useState("");
  const [page, setPage] = useState(1);

  // [BACKEND -> FRONTEND] Everything shown on this page
  const [data, setData] = useState(USE_SAMPLE_DATA ? SAMPLE_DATA : EMPTY_DATA);
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadMonitoring) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // [FRONTEND <-> BACKEND] Fetch the monitoring numbers for the chosen month
  useEffect(() => {
    if (!onLoadMonitoring || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const load = async () => {
      try {
        setIsLoading(true);
        setError("");

        // [FRONTEND -> BACKEND] GET /api/admin/monitoring?period=&page=
        // [BACKEND -> FRONTEND] { periods: [{ key, label }], period,
        //   utilization: { percent, changePercent, items: [{ id, name, percent }] },
        //   availability: { totalUnits, available, rented, maintenance },
        //   pools: { activeCount, total, page, totalPages, items: [{ id, name, orderCode,
        //     statusLabel, quantityLabel, quantityNote, timelineLabel, timelineNote,
        //     steps: [{ label, done }] }] } }
        // PROVISIONAL: confirm field names with backend teammate.
        // Utilization, the trend, unit counts, pool progress, participants, order status
        // and every label are computed by the backend.
        const result = await onLoadMonitoring({ period, page });

        if (!cancelled) setData({ ...EMPTY_DATA, ...result });
      } catch (err) {
        if (!cancelled)
          setError(err?.message || "Failed to load monitoring data.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [onLoadMonitoring, period, page, reloadKey]);

  const utilization = data.utilization;
  const availability = data.availability;
  const pools = data.pools || EMPTY_DATA.pools;
  const items = pools.items || [];

  const change = Number(utilization?.changePercent);
  const hasChange = utilization?.changePercent != null && !Number.isNaN(change);

  const currentPeriod = period || data.period;
  const currentPage = Number(pools.page) || page;
  const totalPages = Number(pools.totalPages) || 1;

  const columns = [
    {
      key: "name",
      header: "Pool",
      render: (pool) => (
        <span className="text-sm font-semibold text-neutral-900">
          {pool.name}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (pool) => (
        // The label text comes from the backend; this only picks the color
        <StatusBadge status="neutral" label={pool.statusLabel} />
      ),
    },
    {
      key: "quantity",
      header: "Quantity",
      render: (pool) =>
        pool.quantityLabel ? (
          <div>
            <p className="text-sm text-neutral-900">{pool.quantityLabel}</p>
            {pool.quantityNote && (
              <p className="mt-0.5 text-[11px] text-neutral-500">
                {pool.quantityNote}
              </p>
            )}
          </div>
        ) : (
          <span className="text-neutral-500">&mdash;</span>
        ),
    },
    {
      key: "timeline",
      header: "Timeline",
      render: (pool) =>
        pool.timelineLabel ? (
          <div>
            <p className="text-sm text-neutral-900">{pool.timelineLabel}</p>
            {pool.timelineNote && (
              <p className="mt-0.5 text-[11px] text-neutral-500">
                {pool.timelineNote}
              </p>
            )}
            {(pool.steps || []).length > 0 && (
              <p className="mt-0.5 text-[11px] text-neutral-600">
                {pool.steps.map((step, index) => (
                  <span key={step.label}>
                    {index > 0 && " \u2192 "}
                    {step.done ? "\u2713 " : ""}
                    {step.label}
                  </span>
                ))}
              </p>
            )}
          </div>
        ) : (
          <span className="text-neutral-500">&mdash;</span>
        ),
    },
    { key: "orderCode", header: "Order ID" },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[#080808]">
            Operations monitor
          </h1>
          <p className="mt-1 text-xs text-neutral-600">
            Track equipment utilization and bulk purchase status.
          </p>
        </div>

        {/* Month options and labels come from the backend */}
        <select
          value={currentPeriod}
          onChange={(e) => {
            setPeriod(e.target.value);
            setPage(1);
          }}
          disabled={(data.periods || []).length === 0}
          aria-label="Choose month"
          className="h-11 shrink-0 rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-900 disabled:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 cursor-pointer"
        >
          {(data.periods || []).map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner className="mt-4" />

      {isLoading && <LoadingState message="Loading monitoring data..." />}

      {!isLoading && error && (
        <ErrorState
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      )}

      {!isLoading && !error && (
        <>
          <div className="mt-6 grid items-stretch gap-6 lg:grid-cols-[1.7fr_1fr]">
            {/* Equipment utilization */}
            <section id="utilization" className={`${CARD} p-6`}>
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
                    <ProgressBar percent={item.percent} />
                  </li>
                ))}
                {(utilization?.items || []).length === 0 && (
                  <li className="text-xs text-neutral-500">
                    No equipment data for this month.
                  </li>
                )}
              </ul>

              <p className="mt-5 text-[10px] text-neutral-500">
                Booked rental days &divide; available rental days
              </p>
            </section>

            {/* Rental availability */}
            <section className={`${CARD} p-6`}>
              <h2 className="text-base font-semibold text-neutral-900">
                Rental availability
              </h2>
              <p className="mt-3 text-xs text-neutral-600">
                {availability?.totalUnits != null
                  ? `${availability.totalUnits} equipment units`
                  : ""}
              </p>

              {/* [BACKEND -> FRONTEND] Counts come from the backend */}
              <dl className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100">
                {[
                  { label: "Available", value: availability?.available },
                  { label: "Rented", value: availability?.rented },
                  { label: "Maintenance", value: availability?.maintenance },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between py-4 text-sm"
                  >
                    <dt className="text-neutral-800">{row.label}</dt>
                    <dd className="font-semibold tabular-nums text-neutral-900">
                      {row.value ?? "--"}
                    </dd>
                  </div>
                ))}
              </dl>

              <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">
                Keep availability and maintenance records current to support
                reservation rules.
              </p>
            </section>
          </div>

          {/* Bulk purchase tracking */}
          <section
            id="bulk-tracking"
            className={`${CARD} mt-6 overflow-hidden`}
          >
            <div className="flex items-center justify-between gap-4 px-6 pb-4 pt-6">
              <h2 className="text-base font-semibold text-neutral-900">
                Bulk purchase tracking
              </h2>
              <p className="text-[11px] text-neutral-500">
                {pools.activeCount ?? pools.total ?? 0} active pools
              </p>
            </div>

            <DataTable
              columns={columns}
              rows={items}
              emptyMessage="No active pools to track."
            />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 px-6 py-4">
              <p className="text-[11px] text-neutral-500">
                Showing {items.length} of {pools.total ?? items.length} active
                pools
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage <= 1}
                    className="rounded-lg bg-[#f4f4f2] px-4 py-2 text-xs font-medium text-neutral-900 disabled:text-neutral-400 disabled:cursor-not-allowed hover:bg-[#e8e8e5] transition cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="rounded-lg bg-[#f4f4f2] px-3.5 py-2 text-xs font-semibold tabular-nums">
                    {currentPage}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={currentPage >= totalPages}
                    className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-900 disabled:text-neutral-400 disabled:cursor-not-allowed hover:bg-[#f4f4f2] transition cursor-pointer"
                  >
                    Next
                  </button>
                </div>

                <div className="flex items-center gap-2 text-[11px] text-neutral-600">
                  <button
                    type="button"
                    onClick={() => scrollTo("utilization")}
                    className="hover:text-neutral-900 hover:underline underline-offset-2 cursor-pointer"
                  >
                    Equipment utilization
                  </button>
                  <span aria-hidden="true">&middot;</span>
                  <button
                    type="button"
                    onClick={() => scrollTo("bulk-tracking")}
                    className="hover:text-neutral-900 hover:underline underline-offset-2 cursor-pointer"
                  >
                    Bulk purchase status
                  </button>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
