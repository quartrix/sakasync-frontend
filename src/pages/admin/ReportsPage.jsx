import { useEffect, useState } from "react";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import StatusLine from "../../components/StatusLine";
import { LoadingState, ErrorState } from "../../components/PageStates";
import { formatPesoWhole } from "../../utils/format";

// Sample data shown ONLY when VITE_USE_SAMPLE_DATA=true.
// Every number and label here is fake preview text.
const SAMPLE_REPORT = {
  periods: [
    { key: "current", label: "01\u201316 June 2026" },
    { key: "previous", label: "May 2026" },
  ],
  period: "current",
  cards: [
    {
      key: "revenue",
      label: "Rental revenue",
      value: 84500,
      format: "peso",
      change: 12,
      changeUnit: "%",
      changeLabel: "vs May",
    },
    {
      key: "rentals",
      label: "Completed rentals",
      value: 48,
      format: "number",
      change: 6,
      changeUnit: "",
      changeLabel: "vs May",
    },
    { key: "members", label: "Members", value: 186, format: "number" },
    { key: "orders", label: "Bulk orders", value: 12, format: "number" },
  ],
  utilization: {
    percent: 76,
    subtitle: "Jan\u2013Dec 2026 \u00b7 Based on available rental days",
    months: [
      { label: "Jan", percent: 52 },
      { label: "Feb", percent: 61 },
      { label: "Mar", percent: 58 },
      { label: "Apr", percent: 68 },
      { label: "May", percent: 72 },
      { label: "Jun", percent: 76 },
    ],
  },
  operations: {
    caption: "This period",
    rows: [
      { label: "Reservation approval rate", value: "94%" },
      { label: "Bulk order fulfillment", value: "92%" },
      { label: "Equipment in maintenance", value: "2 units" },
    ],
  },
  updatedAt: "2026-12-16T11:30:00",
};

const EMPTY_REPORT = {
  periods: [],
  period: "",
  cards: [],
  utilization: null,
  operations: null,
  updatedAt: "",
};

const CARD = "rounded-2xl border border-neutral-200 bg-white";

// Display only: the value and its type come from the backend
const formatCardValue = (card) => {
  if (card.value == null) return "--";
  return card.format === "peso"
    ? formatPesoWhole(card.value)
    : Number(card.value).toLocaleString("en-PH");
};

// "16 Dec 2026, 11:30 AM"
const formatUpdated = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const day = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${day}, ${time}`;
};

// A TypeError from fetch means the server could not be reached at all
const friendlyError = (err, fallback) =>
  err instanceof TypeError
    ? "Cannot reach the server. Please check your connection and try again."
    : err?.message || fallback;

export default function ReportsPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getAdminReports)
  onLoadReports,
  // [FRONTEND -> BACKEND] Callback from apiClient.js (downloadAdminReport)
  onDownload,
}) {
  const [period, setPeriod] = useState("");

  // [BACKEND -> FRONTEND] Everything shown on this page
  const [report, setReport] = useState(
    USE_SAMPLE_DATA ? SAMPLE_REPORT : EMPTY_REPORT,
  );
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadReports) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadMessage, setDownloadMessage] = useState({
    error: "",
    note: "",
  });

  // [FRONTEND <-> BACKEND] Fetch the report for the chosen date range
  useEffect(() => {
    if (!onLoadReports || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const load = async () => {
      try {
        setIsLoading(true);
        setError("");

        // [FRONTEND -> BACKEND] GET /api/admin/reports?period=
        // [BACKEND -> FRONTEND] { periods: [{ key, label }], period,
        //   cards: [{ key, label, value, format: "peso" | "number", change, changeUnit, changeLabel }],
        //   utilization: { percent, subtitle, months: [{ label, percent }] },
        //   operations: { caption, rows: [{ label, value }] }, updatedAt }
        // PROVISIONAL: confirm field names with backend teammate.
        // Revenue, counts, every percentage and every label are computed by the backend.
        const data = await onLoadReports({ period });

        if (!cancelled) setReport({ ...EMPTY_REPORT, ...data });
      } catch (err) {
        if (!cancelled) setError(err?.message || "Failed to load the report.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [onLoadReports, period, reloadKey]);

  const handleDownload = async () => {
    if (isDownloading) return;
    setDownloadMessage({ error: "", note: "" });

    // Design preview (VITE_USE_SAMPLE_DATA=true in .env): no file exists
    if (USE_SAMPLE_DATA) {
      setDownloadMessage({
        error: "",
        note: "Sample mode: no report file is created.",
      });
      return;
    }

    if (!onDownload) {
      setDownloadMessage({
        error: "Downloads are not connected to the server yet.",
        note: "",
      });
      return;
    }

    setIsDownloading(true);
    try {
      // [FRONTEND <-> BACKEND] GET /api/admin/reports/download?period=
      // [BACKEND -> FRONTEND] The report file (the backend picks the format and file name)
      // PROVISIONAL: confirm with backend teammate.
      const { blob, filename } = await onDownload({
        period: period || report.period,
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadMessage({
        error: friendlyError(
          err,
          "Could not download the report. Please try again.",
        ),
        note: "",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const utilization = report.utilization;
  const operations = report.operations;
  const months = utilization?.months || [];
  const currentPeriod = period || report.period;

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[#080808]">
            Reports
          </h1>
          <p className="mt-1 text-xs text-neutral-600">
            View overall operational performance for your cooperative.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Range options and labels come from the backend */}
          <select
            value={currentPeriod}
            onChange={(e) => setPeriod(e.target.value)}
            disabled={(report.periods || []).length === 0}
            aria-label="Choose date range"
            className="h-11 rounded-lg border border-neutral-300 bg-white px-3 text-xs font-medium text-neutral-900 disabled:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 cursor-pointer"
          >
            {(report.periods || []).map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>

          {/* Admin actions use the dark button style, per the design system */}
          <button
            type="button"
            onClick={handleDownload}
            disabled={isDownloading || isLoading || Boolean(error)}
            className="h-11 rounded-lg bg-black px-5 text-xs font-semibold text-white hover:bg-neutral-800 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {isDownloading ? "Preparing..." : "Download report"}
          </button>
        </div>
      </div>

      <StatusLine
        className="mt-2 text-right"
        error={downloadMessage.error}
        note={downloadMessage.note}
      />

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner className="mt-2" />

      {isLoading && <LoadingState message="Loading report..." />}

      {!isLoading && error && (
        <ErrorState
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      )}

      {!isLoading && !error && (
        <>
          {/* [BACKEND -> FRONTEND] Summary cards (labels and numbers from the backend) */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(report.cards || []).map((card) => {
              const change = Number(card.change);
              const hasChange = card.change != null && !Number.isNaN(change);
              return (
                <section key={card.key} className={`${CARD} p-6`}>
                  <p className="text-xs text-neutral-600">{card.label}</p>
                  <p className="mt-3 text-[34px] font-medium leading-none tracking-[-0.02em] text-neutral-900">
                    {formatCardValue(card)}
                  </p>
                  {hasChange && (
                    <p className="mt-3 text-[11px] text-neutral-600">
                      {change >= 0 ? "\u2191" : "\u2193"} {Math.abs(change)}
                      {card.changeUnit || ""} {card.changeLabel}
                    </p>
                  )}
                </section>
              );
            })}
            {(report.cards || []).length === 0 && (
              <p
                className={`${CARD} col-span-full px-6 py-10 text-center text-xs text-neutral-500`}
              >
                No report data for this range yet.
              </p>
            )}
          </div>

          <div className="mt-5 grid items-stretch gap-5 lg:grid-cols-[1.7fr_1fr]">
            {/* Equipment utilization chart */}
            <section className={`${CARD} flex flex-col p-6`}>
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-base font-semibold text-neutral-900">
                  Equipment utilization
                </h2>
                {utilization?.percent != null && (
                  <span className="text-sm font-semibold text-[#2E5A36]">
                    {utilization.percent}%
                  </span>
                )}
              </div>
              {utilization?.subtitle && (
                <p className="mt-3 text-[11px] text-neutral-500">
                  {utilization.subtitle}
                </p>
              )}

              {months.length > 0 ? (
                <ul className="mt-6 flex flex-1 items-end justify-between gap-3 sm:gap-5">
                  {months.map((month) => {
                    // Clamped only so a bar never draws outside the chart
                    const height = Math.min(
                      100,
                      Math.max(0, Number(month.percent) || 0),
                    );
                    return (
                      <li
                        key={month.label}
                        className="flex flex-1 flex-col items-center"
                      >
                        <span className="mb-1.5 text-[11px] tabular-nums text-neutral-700">
                          {month.percent}%
                        </span>
                        {/* Fixed-height track so bar heights are easy to compare */}
                        <div className="flex h-44 w-full items-end justify-center">
                          <div
                            className="w-full max-w-[36px] rounded-md bg-[#91f59a]"
                            style={{ height: `${height}%` }}
                          />
                        </div>
                        <span className="mt-2 text-[11px] text-neutral-700">
                          {month.label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-8 flex-1 text-xs text-neutral-500">
                  No utilization data yet.
                </p>
              )}

              <p className="mt-6 text-[10px] text-neutral-500">
                {report.updatedAt
                  ? `Updated ${formatUpdated(report.updatedAt)} \u00b7 `
                  : ""}
                All cooperative data
              </p>
            </section>

            {/* Overall operations */}
            <section className={`${CARD} p-6`}>
              <h2 className="text-base font-semibold text-neutral-900">
                Overall operations
              </h2>
              {operations?.caption && (
                <p className="mt-3 text-[11px] text-neutral-500">
                  {operations.caption}
                </p>
              )}

              {/* [BACKEND -> FRONTEND] Rows are prepared by the backend */}
              <dl className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100">
                {(operations?.rows || []).map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-4 py-4 text-xs"
                  >
                    <dt className="text-neutral-800">{row.label}</dt>
                    <dd className="text-sm font-semibold tabular-nums text-neutral-900">
                      {row.value}
                    </dd>
                  </div>
                ))}
                {(operations?.rows || []).length === 0 && (
                  <p className="py-4 text-xs text-neutral-500">
                    No operations data yet.
                  </p>
                )}
              </dl>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
