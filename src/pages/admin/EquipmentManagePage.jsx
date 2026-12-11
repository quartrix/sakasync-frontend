import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import StatusBadge from "../../components/StatusBadge";
import DataTable from "../../components/DataTable";
import PhotoFrame from "../../components/PhotoFrame";
import { LoadingState, ErrorState } from "../../components/PageStates";
import { formatPesoWhole } from "../../utils/format";

// Sample data shown ONLY when VITE_USE_SAMPLE_DATA=true.
// The status, counts and service notes here are fake preview values.
const SAMPLE_ITEMS = [
  {
    id: "e1",
    name: "New Holland tractor",
    recordId: "EQ-001",
    status: "available",
    statusLabel: "Available",
    memberRate: 2500,
    serviceNote: "Next service \u00b7 30 Jun",
    imageUrl: "",
  },
  {
    id: "e2",
    name: "Kubota rice harvester",
    recordId: "EQ-008",
    status: "rented",
    statusLabel: "Rented",
    memberRate: 4000,
    serviceNote: "Returns \u00b7 18 Jun",
    imageUrl: "",
  },
  {
    id: "e3",
    name: "Hand tractor",
    recordId: "EQ-014",
    status: "maintenance",
    statusLabel: "Maintenance",
    memberRate: 1200,
    serviceNote: "Service due \u00b7 17 Jun",
    imageUrl: "",
  },
];
const SAMPLE_COUNTS = { available: 18, rented: 4, maintenance: 2, total: 24 };

const TABS = [
  { key: "", label: "All equipment" },
  { key: "available", label: "Available" },
  { key: "maintenance", label: "Maintenance" },
];

const STATUS_OPTIONS = [
  { key: "", label: "Availability" },
  { key: "available", label: "Available" },
  { key: "rented", label: "Rented" },
  { key: "maintenance", label: "Maintenance" },
];

const EMPTY_RESULT = { items: [], total: 0, page: 1, totalPages: 1 };

const CARD = "rounded-2xl border border-neutral-200 bg-white";

export default function EquipmentManagePage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getAdminEquipment)
  onLoadEquipment,
}) {
  const navigate = useNavigate();

  const [status, setStatus] = useState("");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState(""); // the text actually sent, after a short pause
  const [page, setPage] = useState(1);

  // [BACKEND -> FRONTEND] { items, total, page, totalPages, counts }
  const [result, setResult] = useState(EMPTY_RESULT);
  const [counts, setCounts] = useState(USE_SAMPLE_DATA ? SAMPLE_COUNTS : {});
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadEquipment) && !USE_SAMPLE_DATA,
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

  // [FRONTEND <-> BACKEND] Fetch one page of equipment records
  useEffect(() => {
    if (!onLoadEquipment || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const loadEquipment = async () => {
      try {
        setIsLoading(true);
        setError("");

        // [FRONTEND -> BACKEND] GET /api/admin/equipment?status=&search=&page=
        // [BACKEND -> FRONTEND] { items: [{ id, name, recordId, status, statusLabel,
        //   memberRate, serviceNote, imageUrl }], total, page, totalPages,
        //   counts: { available, rented, maintenance, total } }
        // PROVISIONAL: confirm field names with backend teammate.
        // Status (including "Rented"), counts, search, paging and the service note
        // text are all computed by the backend.
        const data = await onLoadEquipment({ status, search, page });

        if (!cancelled) {
          setResult({ ...EMPTY_RESULT, ...data });
          if (data?.counts) setCounts(data.counts);
        }
      } catch (err) {
        if (!cancelled) setError(err?.message || "Failed to load equipment.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadEquipment();

    return () => {
      cancelled = true;
    };
  }, [onLoadEquipment, status, search, page, reloadKey]);

  // Preview only: filter the sample list so the controls can be tried
  const sampleRows = SAMPLE_ITEMS.filter((item) => {
    const q = search.toLowerCase();
    return (
      (!status || item.status === status) &&
      (!q ||
        item.name.toLowerCase().includes(q) ||
        item.recordId.toLowerCase().includes(q))
    );
  });

  const items = USE_SAMPLE_DATA ? sampleRows : result.items || [];
  const total = USE_SAMPLE_DATA
    ? !status && !search
      ? SAMPLE_COUNTS.total
      : sampleRows.length
    : Number(result.total) || 0;
  const totalPages = USE_SAMPLE_DATA ? 1 : Number(result.totalPages) || 1;
  const currentPage = USE_SAMPLE_DATA ? 1 : Number(result.page) || page;

  const changeStatus = (key) => {
    setStatus(key);
    setPage(1);
  };

  const columns = [
    {
      key: "name",
      header: "Equipment",
      render: (item) => (
        <div className="flex items-center gap-3">
          <PhotoFrame
            src={item.imageUrl}
            alt={item.name}
            className="h-9 w-9 shrink-0 rounded-md"
          />
          <span className="text-sm font-semibold text-neutral-900">
            {item.name}
          </span>
        </div>
      ),
    },
    { key: "recordId", header: "Record ID" },
    {
      key: "status",
      header: "Status",
      render: (item) => (
        // The label text comes from the backend; this only picks the color
        <StatusBadge
          status={item.status === "maintenance" ? "pending" : "neutral"}
          label={item.statusLabel || item.status}
        />
      ),
    },
    {
      key: "memberRate",
      header: "Rate / day",
      className: "text-sm font-semibold",
      render: (item) =>
        item.memberRate != null ? formatPesoWhole(item.memberRate) : "",
    },
    { key: "serviceNote", header: "Service & return" },
    {
      key: "open",
      header: "",
      className: "w-12 text-right",
      render: (item) => (
        <Link
          to={`/admin/equipment/${item.id}`}
          aria-label={`Edit ${item.name}`}
          className="text-sm text-neutral-900 hover:text-neutral-600"
        >
          &rarr;
        </Link>
      ),
    },
  ];

  const stats = [
    { label: "Available", value: counts.available },
    { label: "Rented", value: counts.rented },
    { label: "Maintenance", value: counts.maintenance },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[#080808]">
            Equipment
          </h1>
          <p className="mt-1 text-xs text-neutral-600">
            Manage rental inventory, availability, rates and maintenance.
          </p>
        </div>
        {/* Admin actions use the dark button style, per the design system */}
        <button
          type="button"
          onClick={() => navigate("/admin/equipment/new")}
          className="shrink-0 rounded-lg bg-black px-4 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 active:scale-[0.99] transition cursor-pointer"
        >
          + Add equipment
        </button>
      </div>

      {/* [BACKEND -> FRONTEND] Counts come from the backend */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className={`${CARD} p-5`}>
            <p className="text-xs text-neutral-600">{stat.label}</p>
            <p className="mt-3 text-[28px] font-medium leading-none text-neutral-900">
              {stat.value ?? "--"}
            </p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div
        className="mt-6 flex gap-6 border-b border-neutral-200"
        role="tablist"
      >
        {TABS.map((tab) => {
          const isActive = status === tab.key;
          return (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => changeStatus(tab.key)}
              className={`-mb-px border-b-2 pb-2.5 text-xs transition cursor-pointer ${
                isActive
                  ? "border-neutral-900 font-semibold text-neutral-900"
                  : "border-transparent font-medium text-neutral-600 hover:text-neutral-900"
              }`}
            >
              {tab.label}
              {tab.key === "" && counts.total != null && ` ${counts.total}`}
            </button>
          );
        })}
      </div>

      {/* Search + availability */}
      <div className="mt-5 flex items-stretch gap-3">
        <div className="relative flex-1">
          <label
            htmlFor="equipment-search"
            className="absolute -top-2 left-3 bg-[#f7f8f6] px-1 text-[10px] text-neutral-600"
          >
            Search equipment
          </label>
          <input
            id="equipment-search"
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Equipment name or record ID"
            className="h-12 w-full rounded-lg border border-neutral-300 bg-transparent px-4 text-base text-neutral-900 placeholder:text-neutral-600 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20"
          />
        </div>
        <select
          value={status}
          onChange={(e) => changeStatus(e.target.value)}
          aria-label="Filter by availability"
          className="h-12 shrink-0 rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 cursor-pointer"
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.label} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner className="mt-4" />

      {/* Records */}
      <section className={`${CARD} mt-5 overflow-hidden`}>
        <div className="flex items-center justify-between gap-4 px-6 pb-4 pt-6">
          <h2 className="text-base font-semibold text-neutral-900">
            Equipment records
          </h2>
          <p className="text-[11px] text-neutral-500">
            {counts.total ?? total} total records
          </p>
        </div>

        {isLoading && <LoadingState message="Loading equipment..." />}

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
              rows={items}
              emptyMessage={
                search || status
                  ? "No equipment matches your filters."
                  : "No equipment yet. Press + Add equipment to create the first record."
              }
            />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 px-6 py-4">
              <p className="text-[11px] text-neutral-500">
                Showing {items.length} of {total} equipment records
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

      <p className="mt-4 text-[11px] text-neutral-500">
        Select a record to update rates, rental availability or service status.
      </p>
    </div>
  );
}
