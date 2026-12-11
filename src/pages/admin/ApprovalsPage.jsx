import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import StatusBadge from "../../components/StatusBadge";
import DataTable from "../../components/DataTable";
import { LoadingState, ErrorState } from "../../components/PageStates";
import { formatDayRange, formatPesoWhole } from "../../utils/format";

// Sample data shown ONLY when VITE_USE_SAMPLE_DATA=true.
// The statuses, totals and counts here are fake preview values.
const SAMPLE_ROWS = {
  review: [
    {
      id: "r1",
      requestCode: "RS-00418",
      requesterName: "Pedro Ramos",
      membershipLabel: "Non-member",
      equipmentName: "New Holland tractor",
      startDate: "2026-12-18",
      endDate: "2026-12-19",
      durationDays: 2,
      totalPrice: 6000,
      status: "pending",
      statusLabel: "Policy confirmation",
      statusNote: "Equipment available",
    },
    {
      id: "r2",
      requestCode: "RS-00419",
      requesterName: "Liza Mendoza",
      membershipLabel: "Non-member",
      equipmentName: "Hand tractor",
      startDate: "2026-12-21",
      endDate: "2026-12-21",
      durationDays: 1,
      totalPrice: 1500,
      status: "pending",
      statusLabel: "Policy confirmation",
      statusNote: "Equipment available",
    },
  ],
  approved: [
    {
      id: "r3",
      requestCode: "RS-00416",
      requesterName: "Ana Dela Cruz",
      membershipLabel: "Member",
      equipmentName: "Rice harvester",
      startDate: "2026-12-20",
      endDate: "2026-12-20",
      durationDays: 1,
      totalPrice: 4000,
      status: "approved",
      statusLabel: "Auto-approved",
      statusNote: "",
    },
  ],
};
SAMPLE_ROWS.all = [...SAMPLE_ROWS.review, ...SAMPLE_ROWS.approved];
const SAMPLE_COUNTS = { review: 4, approved: 1, all: 3 };

const TABS = [
  {
    key: "review",
    label: "To review",
    title: "Needs admin confirmation",
    tag: "Non-member requests",
  },
  {
    key: "approved",
    label: "Approved",
    title: "Approved reservations",
    tag: "",
  },
  { key: "all", label: "All reservations", title: "All reservations", tag: "" },
];

const EMPTY_RESULT = {
  reservations: [],
  total: 0,
  page: 1,
  totalPages: 1,
  recent: [],
};

const CARD = "rounded-2xl border border-neutral-200 bg-white";

export default function ApprovalsPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getAdminReservations)
  onLoadReservations,
}) {
  const [tab, setTab] = useState("review");
  const [page, setPage] = useState(1);

  // [BACKEND -> FRONTEND] { reservations, total, page, totalPages, counts, recent }
  const [result, setResult] = useState(EMPTY_RESULT);
  const [counts, setCounts] = useState(USE_SAMPLE_DATA ? SAMPLE_COUNTS : {});
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadReservations) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // [FRONTEND <-> BACKEND] Fetch one page of reservations
  useEffect(() => {
    if (!onLoadReservations || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const load = async () => {
      try {
        setIsLoading(true);
        setError("");

        // [FRONTEND -> BACKEND] GET /api/admin/reservations?status=&page=
        // [BACKEND -> FRONTEND] { reservations: [{ id, requestCode, requesterName,
        //   membershipLabel, equipmentName, startDate, endDate, durationDays, totalPrice,
        //   status, statusLabel, statusNote }], total, page, totalPages,
        //   counts: { review, approved, all },
        //   recent: [{ id, requesterName, equipmentName, dateLabel, requestCode, statusLabel }] }
        // PROVISIONAL: confirm field names with backend teammate.
        // Auto-approval, conflict checks, totals, day counts and counts are backend work.
        const data = await onLoadReservations({ status: tab, page });

        if (!cancelled) {
          setResult({ ...EMPTY_RESULT, ...data });
          if (data?.counts) setCounts(data.counts);
        }
      } catch (err) {
        if (!cancelled)
          setError(err?.message || "Failed to load reservations.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [onLoadReservations, tab, page, reloadKey]);

  const rows = USE_SAMPLE_DATA
    ? SAMPLE_ROWS[tab] || []
    : result.reservations || [];
  const total = USE_SAMPLE_DATA
    ? tab === "review"
      ? SAMPLE_COUNTS.review
      : rows.length
    : Number(result.total) || 0;
  const totalPages = USE_SAMPLE_DATA ? 1 : Number(result.totalPages) || 1;
  const currentPage = USE_SAMPLE_DATA ? 1 : Number(result.page) || page;

  // Sample "recently processed" row (fake)
  const recent = USE_SAMPLE_DATA
    ? [
        {
          id: "r3",
          requesterName: "Ana Dela Cruz",
          equipmentName: "Rice harvester",
          dateLabel: "20 Dec",
          requestCode: "RS-00416",
          statusLabel: "Auto-approved",
        },
      ]
    : result.recent || [];

  const active = TABS.find((t) => t.key === tab);

  const changeTab = (key) => {
    if (key === tab) return;
    setTab(key);
    setPage(1);
  };

  const columns = [
    {
      key: "requester",
      header: "Requester",
      render: (r) => (
        <div>
          <p className="text-sm font-semibold text-neutral-900">
            {r.requesterName}
          </p>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            {r.requestCode} &middot; {r.membershipLabel}
          </p>
        </div>
      ),
    },
    { key: "equipmentName", header: "Equipment", className: "text-sm" },
    {
      key: "dates",
      header: "Rental dates",
      className: "text-sm",
      render: (r) => (
        <span>
          {formatDayRange(r.startDate, r.endDate)}
          {r.durationDays != null &&
            ` \u00b7 ${r.durationDays} ${r.durationDays === 1 ? "day" : "days"}`}
        </span>
      ),
    },
    {
      key: "totalPrice",
      header: "Total",
      className: "text-sm font-semibold",
      render: (r) =>
        r.totalPrice != null ? formatPesoWhole(r.totalPrice) : "",
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <div>
          {/* The label text comes from the backend; this only picks the color */}
          <StatusBadge
            status={r.status === "rejected" ? "rejected" : "neutral"}
            label={r.statusLabel || r.status}
          />
          {r.statusNote && (
            <p className="mt-1 text-[10px] text-neutral-500">{r.statusNote}</p>
          )}
        </div>
      ),
    },
    {
      key: "action",
      header: "Action",
      render: (r) => (
        <Link
          to={`/admin/reservations/${r.id}`}
          className="text-xs font-semibold text-neutral-900 hover:underline underline-offset-2"
        >
          {r.status === "pending" ? "Review" : "View"} &rarr;
        </Link>
      ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8">
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[#080808]">
        Reservations
      </h1>
      <p className="mt-1 text-xs text-neutral-600">
        Review requests that need confirmation and monitor automatic processing.
      </p>

      {/* Tabs */}
      <div
        className="mt-6 flex gap-6 border-b border-neutral-200"
        role="tablist"
      >
        {TABS.map((item) => {
          const isActive = tab === item.key;
          const count = item.key === "review" ? counts.review : null;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => changeTab(item.key)}
              className={`-mb-px border-b-2 pb-2.5 text-xs transition cursor-pointer ${
                isActive
                  ? "border-neutral-900 font-semibold text-neutral-900"
                  : "border-transparent font-medium text-neutral-600 hover:text-neutral-900"
              }`}
            >
              {item.label}
              {count != null && count > 0 && ` ${count}`}
            </button>
          );
        })}
      </div>

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner className="mt-4" />

      {/* Policy note (the rule itself is enforced by the backend) */}
      <section className={`${CARD} mt-5 px-6 py-5`}>
        <h2 className="text-sm font-semibold text-neutral-900">
          Member requests are automatic
        </h2>
        <p className="mt-1 text-xs text-neutral-600">
          Available equipment is approved automatically. Conflicts are declined
          by availability rules.
        </p>
      </section>

      {/* Table card */}
      <section className={`${CARD} mt-5 overflow-hidden`}>
        <div className="flex items-center justify-between gap-4 px-6 pb-4 pt-6">
          <h2 className="text-base font-semibold text-neutral-900">
            {active.title}
          </h2>
          {active.tag && (
            <p className="text-[11px] text-neutral-500">{active.tag}</p>
          )}
        </div>

        {isLoading && <LoadingState message="Loading reservations..." />}

        {!isLoading && error && (
          <ErrorState
            message={error}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        )}

        {!isLoading && !error && (
          <>
            <DataTable
              columns={columns}
              rows={rows}
              emptyMessage={
                tab === "review"
                  ? "No requests need confirmation."
                  : "No reservations here yet."
              }
            />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 px-6 py-4">
              <p className="text-[11px] text-neutral-500">
                Showing {rows.length} of {total}{" "}
                {tab === "review" ? "requests to review" : "reservations"}
              </p>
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
            </div>
          </>
        )}
      </section>

      {/* Recently processed */}
      {tab === "review" && !isLoading && !error && recent.length > 0 && (
        <section className={`${CARD} mt-5 px-6 py-6`}>
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-neutral-900">
              Recently processed
            </h2>
            <button
              type="button"
              onClick={() => changeTab("all")}
              className="text-xs font-medium text-neutral-900 hover:underline underline-offset-2 cursor-pointer"
            >
              View all &rarr;
            </button>
          </div>

          <ul className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100">
            {recent.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4 text-xs text-neutral-800"
              >
                <span className="min-w-32 font-semibold text-neutral-900">
                  {item.requesterName}
                </span>
                <span className="min-w-32">{item.equipmentName}</span>
                <span className="min-w-32 text-neutral-600">
                  {item.dateLabel} &middot; {item.requestCode}
                </span>
                <StatusBadge status="neutral" label={item.statusLabel} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
