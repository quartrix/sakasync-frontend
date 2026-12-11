import { useEffect, useState } from "react";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import DataTable from "../../components/DataTable";
import { LoadingState, ErrorState } from "../../components/PageStates";
import { todayKey } from "../../utils/format";

// Sample data shown ONLY when VITE_USE_SAMPLE_DATA=true.
// Every entry here is fake preview text.
const SAMPLE_ENTRIES = [
  {
    id: "a1",
    type: "change",
    occurredAt: "2026-12-16T11:10:00",
    action: "Equipment status updated",
    recordCode: "EQ-014",
    recordName: "Hand tractor",
    details: "Operational \u2192 Maintenance",
    adminName: "Ana Reyes",
    adminRole: "Administrator",
  },
  {
    id: "a2",
    type: "approval",
    occurredAt: "2026-12-16T10:45:00",
    action: "Reservation approved",
    recordCode: "RS-00412",
    recordName: "Miguel Torres",
    details: "Non-member eligibility confirmed",
    adminName: "Ana Reyes",
    adminRole: "Administrator",
  },
  {
    id: "a3",
    type: "approval",
    occurredAt: "2026-12-16T10:30:00",
    action: "Pool request accepted",
    recordCode: "PL-0007",
    recordName: "Corn seed \u00b7 June",
    details: "New pool opened for members",
    adminName: "Luis Garcia",
    adminRole: "Administrator",
  },
  {
    id: "a4",
    type: "approval",
    occurredAt: "2026-12-16T10:15:00",
    action: "Membership not granted",
    recordCode: "FA-00279",
    recordName: "Roberto Cruz",
    details: "Reason: Not found in farmer registry",
    adminName: "Ana Reyes",
    adminRole: "Administrator",
  },
  {
    id: "a5",
    type: "change",
    occurredAt: "2026-12-16T09:55:00",
    action: "Equipment rate updated",
    recordCode: "EQ-008",
    recordName: "Rice harvester",
    details: "Member rate: \u20b13,800 \u2192 \u20b14,000 / day",
    adminName: "Luis Garcia",
    adminRole: "Administrator",
  },
];
const SAMPLE_ADMINS = [
  { id: "ad1", name: "Ana Reyes" },
  { id: "ad2", name: "Luis Garcia" },
];

const TABS = [
  { key: "", label: "All actions" },
  { key: "approval", label: "Approvals" },
  { key: "change", label: "Changes" },
];

const EMPTY_RESULT = {
  entries: [],
  total: 0,
  page: 1,
  totalPages: 1,
  administrators: [],
  dateLabel: "",
};

const CARD = "rounded-2xl border border-neutral-200 bg-white";

// "11:10 AM" (display only)
const formatTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
};

export default function AuditLogPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getAdminAuditLog)
  onLoadLog,
}) {
  const [type, setType] = useState("");
  const [date, setDate] = useState(""); // empty = the backend's default (today)
  const [adminId, setAdminId] = useState("");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState(""); // the text actually sent, after a short pause
  const [page, setPage] = useState(1);

  // [BACKEND -> FRONTEND] { entries, total, page, totalPages, administrators, dateLabel }
  const [result, setResult] = useState(EMPTY_RESULT);
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadLog) && !USE_SAMPLE_DATA,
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

  // [FRONTEND <-> BACKEND] Fetch one page of the audit log
  useEffect(() => {
    if (!onLoadLog || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const load = async () => {
      try {
        setIsLoading(true);
        setError("");

        // [FRONTEND -> BACKEND] GET /api/admin/audit-log?type=&date=&adminId=&search=&page=
        // [BACKEND -> FRONTEND] { entries: [{ id, type: "approval" | "change", occurredAt,
        //   action, recordCode, recordName, details, adminName, adminRole }],
        //   total, page, totalPages, administrators: [{ id, name }], dateLabel }
        // PROVISIONAL: confirm field names with backend teammate.
        // The backend writes every entry when an admin acts. This page never creates,
        // edits or deletes entries, and all text comes from the backend.
        const data = await onLoadLog({ type, date, adminId, search, page });

        if (!cancelled) setResult({ ...EMPTY_RESULT, ...data });
      } catch (err) {
        if (!cancelled)
          setError(err?.message || "Failed to load the audit log.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [onLoadLog, type, date, adminId, search, page, reloadKey]);

  // Preview only: filter the sample list so the controls can be tried
  const sampleRows = SAMPLE_ENTRIES.filter((entry) => {
    const q = search.toLowerCase();
    const adminName = SAMPLE_ADMINS.find((a) => a.id === adminId)?.name;
    return (
      (!type || entry.type === type) &&
      (!adminName || entry.adminName === adminName) &&
      (!q ||
        [entry.action, entry.recordCode, entry.recordName, entry.adminName]
          .join(" ")
          .toLowerCase()
          .includes(q))
    );
  });

  const entries = USE_SAMPLE_DATA ? sampleRows : result.entries || [];
  const total = USE_SAMPLE_DATA ? sampleRows.length : Number(result.total) || 0;
  const totalPages = USE_SAMPLE_DATA ? 1 : Number(result.totalPages) || 1;
  const currentPage = USE_SAMPLE_DATA ? 1 : Number(result.page) || page;
  const administrators = USE_SAMPLE_DATA
    ? SAMPLE_ADMINS
    : result.administrators || [];

  const resetPage = () => setPage(1);

  const columns = [
    {
      key: "time",
      header: "Time",
      className: "text-neutral-600",
      render: (entry) => formatTime(entry.occurredAt),
    },
    {
      key: "action",
      header: "Action",
      render: (entry) => (
        <span className="text-sm font-semibold text-neutral-900">
          {entry.action}
        </span>
      ),
    },
    {
      key: "record",
      header: "Affected record",
      render: (entry) => (
        <div>
          <p className="text-sm font-semibold text-neutral-900">
            {entry.recordCode}
          </p>
          {entry.recordName && (
            <p className="mt-0.5 text-[11px] text-neutral-500">
              {entry.recordName}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "details",
      header: "Details",
      render: (entry) => entry.details,
    },
    {
      key: "admin",
      header: "Administrator",
      render: (entry) => (
        <div>
          <p className="text-sm font-semibold text-neutral-900">
            {entry.adminName}
          </p>
          {entry.adminRole && (
            <p className="mt-0.5 text-[11px] text-neutral-500">
              {entry.adminRole}
            </p>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[#080808]">
            Audit log
          </h1>
          <p className="mt-1 text-xs text-neutral-600">
            Read-only history of administrator actions and decisions.
          </p>
        </div>

        {/* Day picker: empty means the backend's default (today) */}
        <div className="flex items-center gap-2">
          <label htmlFor="audit-date" className="sr-only">
            Choose day
          </label>
          <input
            id="audit-date"
            type="date"
            max={todayKey()}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              resetPage();
            }}
            className="h-11 rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 cursor-pointer"
          />
          {date && (
            <button
              type="button"
              onClick={() => {
                setDate("");
                resetPage();
              }}
              className="text-xs font-medium text-neutral-900 underline underline-offset-2 hover:text-neutral-600 cursor-pointer"
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div
        className="mt-6 flex gap-6 border-b border-neutral-200"
        role="tablist"
      >
        {TABS.map((tab) => {
          const isActive = type === tab.key;
          return (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setType(tab.key);
                resetPage();
              }}
              className={`-mb-px border-b-2 pb-2.5 text-xs transition cursor-pointer ${
                isActive
                  ? "border-neutral-900 font-semibold text-neutral-900"
                  : "border-transparent font-medium text-neutral-600 hover:text-neutral-900"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search + filter */}
      <div className="mt-5 flex items-stretch gap-3">
        <div className="relative flex-1">
          <label
            htmlFor="audit-search"
            className="absolute -top-2 left-3 bg-[#f7f8f6] px-1 text-[10px] text-neutral-600"
          >
            Search audit log
          </label>
          <input
            id="audit-search"
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Action, record or administrator"
            className="h-12 w-full rounded-lg border border-neutral-300 bg-transparent px-4 text-base text-neutral-900 placeholder:text-neutral-600 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20"
          />
        </div>

        {/* Administrators come from the backend */}
        <select
          value={adminId}
          onChange={(e) => {
            setAdminId(e.target.value);
            resetPage();
          }}
          aria-label="Filter by administrator"
          className="h-12 shrink-0 rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 cursor-pointer"
        >
          <option value="">Filter</option>
          {administrators.map((admin) => (
            <option key={admin.id} value={admin.id}>
              {admin.name}
            </option>
          ))}
        </select>
      </div>

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner className="mt-4" />

      <section className={`${CARD} mt-5 overflow-hidden`}>
        <div className="flex items-center justify-between gap-4 px-6 pb-4 pt-6">
          <h2 className="text-base font-semibold text-neutral-900">
            Administrator actions
          </h2>
          <p className="text-[11px] text-neutral-500">
            {result.dateLabel && !USE_SAMPLE_DATA
              ? `${result.dateLabel} \u00b7 Read-only history`
              : "Read-only history"}
          </p>
        </div>

        {isLoading && <LoadingState message="Loading audit log..." />}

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
              rows={entries}
              emptyMessage={
                search || type || adminId || date
                  ? "No actions match your filters."
                  : "No administrator actions recorded for this day."
              }
            />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 px-6 py-4">
              <p className="text-[11px] text-neutral-500">
                Showing {entries.length} of {total} actions. Actions include the
                actor, time, affected record and decision details.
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
