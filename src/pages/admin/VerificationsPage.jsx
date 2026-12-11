import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import StatusBadge from "../../components/StatusBadge";
import DataTable from "../../components/DataTable";
import { LoadingState, ErrorState } from "../../components/PageStates";

// Sample data shown ONLY when VITE_USE_SAMPLE_DATA=true.
// The match results and totals here are fake preview values.
const SAMPLE_FARMERS = {
  pending: [
    {
      id: "f1",
      fullName: "Maria Santos",
      registryId: "04-012-001284",
      registryResult: "Match found",
      registryMatch: true,
      submittedAt: "2026-12-16T09:15:00",
    },
    {
      id: "f2",
      fullName: "Jose Reyes",
      registryId: "04-012-001307",
      registryResult: "Not in registry",
      registryMatch: false,
      submittedAt: "2026-12-16T08:40:00",
    },
    {
      id: "f3",
      fullName: "Ana Dela Cruz",
      registryId: "04-012-001318",
      registryResult: "Match found",
      registryMatch: true,
      submittedAt: "2026-12-15T16:20:00",
    },
  ],
  approved: [
    {
      id: "f4",
      fullName: "Pedro Lim",
      registryId: "04-012-001102",
      registryResult: "Match found",
      registryMatch: true,
      submittedAt: "2026-12-10T10:05:00",
    },
  ],
  rejected: [
    {
      id: "f5",
      fullName: "Carlo Mendoza",
      registryId: "04-012-000977",
      registryResult: "Not in registry",
      registryMatch: false,
      submittedAt: "2026-12-08T13:30:00",
    },
  ],
};
const SAMPLE_COUNTS = { pending: 6, approved: 1, rejected: 1 };

const TABS = [
  {
    key: "pending",
    label: "Membership review",
    title: "Awaiting membership review",
  },
  { key: "approved", label: "Members", title: "Members" },
  { key: "rejected", label: "Non-members", title: "Non-members" },
];

const EMPTY_RESULT = { farmers: [], total: 0, page: 1, totalPages: 1 };

// "16 Dec · 9:15 AM" (display only)
const formatSubmitted = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const day = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${day} \u00b7 ${time}`;
};

export default function VerificationsPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getAdminFarmers)
  onLoadFarmers,
}) {
  const [tab, setTab] = useState("pending");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState(""); // the text actually sent, after a short pause
  const [sort, setSort] = useState("oldest");
  const [page, setPage] = useState(1);

  // [BACKEND -> FRONTEND] { farmers, total, page, totalPages, counts }
  const [result, setResult] = useState(EMPTY_RESULT);
  const [counts, setCounts] = useState(USE_SAMPLE_DATA ? SAMPLE_COUNTS : {});
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadFarmers) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Wait a moment after typing before asking the backend
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchText]);

  // [FRONTEND <-> BACKEND] Fetch one page of farmer accounts
  useEffect(() => {
    if (!onLoadFarmers || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const loadFarmers = async () => {
      try {
        setIsLoading(true);
        setError("");

        // [FRONTEND -> BACKEND] GET /api/admin/farmers?status=&search=&sort=&page=
        // [BACKEND -> FRONTEND] { farmers: [{ id, fullName, registryId, registryResult,
        //   registryMatch, submittedAt }], total, page, totalPages,
        //   counts: { pending, approved, rejected } }
        // PROVISIONAL: confirm field names with backend teammate.
        // KYC matching, search, sorting, paging and counts are all backend work.
        const data = await onLoadFarmers({ status: tab, search, sort, page });

        if (!cancelled) {
          setResult({ ...EMPTY_RESULT, ...data });
          if (data?.counts) setCounts(data.counts);
        }
      } catch (err) {
        if (!cancelled)
          setError(err?.message || "Failed to load farmer accounts.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadFarmers();

    return () => {
      cancelled = true;
    };
  }, [onLoadFarmers, tab, search, sort, page, reloadKey]);

  // Preview only: filter and sort the sample list so the controls can be tried
  const sampleRows = (SAMPLE_FARMERS[tab] || [])
    .filter((f) => {
      const q = search.toLowerCase();
      return (
        !q || f.fullName.toLowerCase().includes(q) || f.registryId.includes(q)
      );
    })
    .sort((a, b) =>
      sort === "oldest"
        ? a.submittedAt.localeCompare(b.submittedAt)
        : b.submittedAt.localeCompare(a.submittedAt),
    );

  const farmers = USE_SAMPLE_DATA ? sampleRows : result.farmers || [];
  const total = USE_SAMPLE_DATA
    ? tab === "pending" && !search
      ? SAMPLE_COUNTS.pending
      : sampleRows.length
    : Number(result.total) || 0;
  const totalPages = USE_SAMPLE_DATA ? 1 : Number(result.totalPages) || 1;
  const currentPage = USE_SAMPLE_DATA ? 1 : Number(result.page) || page;

  const activeTab = TABS.find((t) => t.key === tab);
  const isPending = tab === "pending";

  const changeTab = (key) => {
    if (key === tab) return;
    setTab(key);
    setPage(1);
  };

  const columns = [
    {
      key: "farmer",
      header: "Farmer",
      render: (f) => (
        <div>
          <p className="text-sm font-semibold text-neutral-900">{f.fullName}</p>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            Farmer registration
          </p>
        </div>
      ),
    },
    { key: "registryId", header: "Registry ID", className: "text-sm" },
    {
      key: "registryResult",
      header: "Registry result",
      render: (f) => (
        // The result text comes from the backend; this only picks the badge color
        <StatusBadge
          status={f.registryMatch ? "neutral" : "pending"}
          label={f.registryResult}
        />
      ),
    },
    {
      key: "submittedAt",
      header: "Submitted",
      className: "text-sm",
      render: (f) => formatSubmitted(f.submittedAt),
    },
    {
      key: "action",
      header: "Action",
      render: (f) => (
        <Link
          to={`/admin/verifications/${f.id}`}
          className="text-xs font-semibold text-neutral-900 hover:underline underline-offset-2"
        >
          {isPending ? "Review" : "View"} &rarr;
        </Link>
      ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8">
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[#080808]">
        Farmer accounts
      </h1>
      <p className="mt-1 text-xs text-neutral-600">
        Review farmer registrations against the official registry.
      </p>

      {/* Tabs */}
      <div
        className="mt-6 flex gap-6 border-b border-neutral-200"
        role="tablist"
      >
        {TABS.map((item) => {
          const isActive = tab === item.key;
          const count = item.key === "pending" ? counts.pending : null;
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

      {/* Search + sort */}
      <div className="mt-5 flex items-stretch gap-3">
        <div className="relative flex-1">
          <label
            htmlFor="farmer-search"
            className="absolute -top-2 left-3 bg-[#f7f8f6] px-1 text-[10px] text-neutral-600"
          >
            Search farmers
          </label>
          <input
            id="farmer-search"
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Name or registry ID"
            className="h-12 w-full rounded-lg border border-neutral-300 bg-transparent px-4 text-base text-neutral-900 placeholder:text-neutral-600 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setSort((s) => (s === "oldest" ? "newest" : "oldest"));
            setPage(1);
          }}
          className="h-12 shrink-0 rounded-lg border border-neutral-300 bg-white px-4 text-xs font-medium text-neutral-900 hover:bg-[#f4f4f2] transition cursor-pointer"
        >
          {sort === "oldest" ? "Oldest first" : "Newest first"}
        </button>
      </div>

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner className="mt-4" />

      {/* Table card */}
      <section className="mt-5 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
        <h2 className="px-6 pb-4 pt-6 text-base font-semibold text-neutral-900">
          {activeTab.title}
        </h2>

        {isLoading && <LoadingState message="Loading farmer accounts..." />}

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
              rows={farmers}
              emptyMessage={
                search
                  ? "No farmers match your search."
                  : isPending
                    ? "No accounts are waiting for verification."
                    : "No accounts here yet."
              }
            />

            {/* Footer: count + paging */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 px-6 py-4">
              <p className="text-[11px] text-neutral-500">
                Showing {farmers.length} of {total} {tab} accounts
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
    </div>
  );
}
