import { useEffect, useState } from "react";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import StatusBadge from "../../components/StatusBadge";
import StatusLine from "../../components/StatusLine";
import { LoadingState, ErrorState } from "../../components/PageStates";

// Sample data shown ONLY when VITE_USE_SAMPLE_DATA=true.
// Every value here is fake preview text.
const SAMPLE_REQUESTS = [
  {
    id: "q1",
    type: "new_pool",
    typeLabel: "New pool",
    status: "pending",
    title: "Organic fertilizer",
    submittedAt: "2026-12-16T11:05:00",
    requestedBy: "Elena Garcia",
    membershipLabel: "Member",
    details: [],
  },
  {
    id: "q2",
    type: "new_pool",
    typeLabel: "New pool",
    status: "pending",
    title: "Certified rice seed",
    submittedAt: "2026-12-16T09:40:00",
    requestedBy: "Carlo Aquino",
    membershipLabel: "Member",
    details: [],
  },
  {
    id: "q3",
    type: "new_pool",
    typeLabel: "New pool",
    status: "pending",
    title: "Corn seed",
    submittedAt: "2026-12-15T15:10:00",
    requestedBy: "Rosa Villanueva",
    membershipLabel: "Member",
    details: [],
  },
];

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "accepted", label: "Accepted" },
  { key: "rejected", label: "Rejected" },
];

const SAMPLE_LIMIT = 2; // the sample list shows 2 cards until "View all requests"
const EMPTY_RESULT = { requests: [], total: 0 };

const CARD = "rounded-2xl border border-neutral-200 bg-white";

// "16 Dec, 11:05 AM" (display only)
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
  return `${day}, ${time}`;
};

// A TypeError from fetch means the server could not be reached at all
const friendlyError = (err, fallback) =>
  err instanceof TypeError
    ? "Cannot reach the server. Please check your connection and try again."
    : err?.message || fallback;

export default function PoolManagePage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getAdminPoolRequests)
  onLoadRequests,
  // [FRONTEND -> BACKEND] Callback from apiClient.js (decideAdminPoolRequest)
  onDecide,
}) {
  const [tab, setTab] = useState("pending");
  const [showAll, setShowAll] = useState(false);

  // [BACKEND -> FRONTEND] { requests, total, counts }
  const [result, setResult] = useState(EMPTY_RESULT);
  const [counts, setCounts] = useState({});
  const [sampleRequests, setSampleRequests] = useState(SAMPLE_REQUESTS);
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadRequests) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Which card is busy, which one is asking for a rejection reason
  const [busyId, setBusyId] = useState("");
  const [rejectingId, setRejectingId] = useState("");
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState({ id: "", message: "" });

  // [FRONTEND <-> BACKEND] Fetch pool requests for the selected tab
  useEffect(() => {
    if (!onLoadRequests || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const load = async () => {
      try {
        setIsLoading(true);
        setError("");

        // [FRONTEND -> BACKEND] GET /api/admin/pool-requests?status=&all=
        // [BACKEND -> FRONTEND] { requests: [{ id, type: "new_pool" | "add_product", typeLabel,
        //   status, statusLabel, title, submittedAt, requestedBy, membershipLabel,
        //   details: [{ label, value }] }], total,
        //   counts: { pending, accepted, rejected } }
        // PROVISIONAL: confirm field names with backend teammate.
        // Only members can submit these; the backend enforces that, builds the detail
        // text, and counts the requests.
        const data = await onLoadRequests({
          status: tab,
          all: showAll ? "true" : "",
        });

        if (!cancelled) {
          setResult({ ...EMPTY_RESULT, ...data });
          if (data?.counts) setCounts(data.counts);
        }
      } catch (err) {
        if (!cancelled)
          setError(err?.message || "Failed to load pool requests.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [onLoadRequests, tab, showAll, reloadKey]);

  // Preview only: filter the sample list so the buttons can be tried
  const sampleForTab = sampleRequests.filter((r) => r.status === tab);
  const rows = USE_SAMPLE_DATA
    ? showAll || tab !== "pending"
      ? sampleForTab
      : sampleForTab.slice(0, SAMPLE_LIMIT)
    : result.requests || [];
  const total = USE_SAMPLE_DATA
    ? sampleForTab.length
    : Number(result.total) || 0;
  const pendingCount = USE_SAMPLE_DATA
    ? sampleRequests.filter((r) => r.status === "pending").length
    : counts.pending;

  const changeTab = (key) => {
    if (key === tab) return;
    setTab(key);
    setShowAll(false);
    setRejectingId("");
    setReason("");
    setActionError({ id: "", message: "" });
  };

  const handleDecision = async (request, decision) => {
    if (busyId) return;

    const note = reason.trim();
    // Display check only; the backend validates this too
    if (decision === "reject" && !note) {
      setActionError({
        id: request.id,
        message: "Please add a reason before rejecting.",
      });
      return;
    }
    setActionError({ id: "", message: "" });

    // Design preview (VITE_USE_SAMPLE_DATA=true in .env): nothing is saved
    if (USE_SAMPLE_DATA) {
      setSampleRequests((prev) =>
        prev.map((r) =>
          r.id === request.id
            ? {
                ...r,
                status: decision === "accept" ? "accepted" : "rejected",
                statusLabel: decision === "accept" ? "Accepted" : "Rejected",
              }
            : r,
        ),
      );
      setRejectingId("");
      setReason("");
      return;
    }

    if (!onDecide) {
      setActionError({
        id: request.id,
        message: "Decisions are not connected to the server yet.",
      });
      return;
    }

    setBusyId(request.id);
    try {
      // [FRONTEND <-> BACKEND] POST /api/admin/pool-requests/:id/decision
      // { decision: "accept" | "reject", note }
      // [BACKEND -> FRONTEND] { status }
      // PROVISIONAL: confirm with backend teammate. On accept the backend creates the pool
      // (or adds the product to the existing one), writes the audit log, and notifies the
      // requesting member through notification-service.
      await onDecide({ requestId: request.id, decision, note });
      setRejectingId("");
      setReason("");
      setReloadKey((key) => key + 1);
    } catch (err) {
      // [BACKEND -> FRONTEND] e.g. "This request was already handled."
      setActionError({
        id: request.id,
        message: friendlyError(
          err,
          "Could not save the decision. Please try again.",
        ),
      });
    } finally {
      setBusyId("");
    }
  };

  const remaining = total - rows.length;

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8">
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[#080808]">
        Pool requests
      </h1>
      <p className="mt-1 text-xs text-neutral-600">
        Review new pools and products requested for an existing pool.
      </p>

      {/* Tabs */}
      <div
        className="mt-6 flex gap-6 border-b border-neutral-200"
        role="tablist"
      >
        {TABS.map((item) => {
          const isActive = tab === item.key;
          const count = item.key === "pending" ? pendingCount : null;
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
      <SampleBanner
        message="Sample data (nothing will be saved)"
        className="mt-4"
      />

      {isLoading && <LoadingState message="Loading pool requests..." />}

      {!isLoading && error && (
        <ErrorState
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      )}

      {!isLoading && !error && rows.length === 0 && (
        <p
          className={`${CARD} mt-5 px-6 py-10 text-center text-xs text-neutral-500`}
        >
          {tab === "pending"
            ? "No pool requests are waiting for review."
            : "Nothing here yet."}
        </p>
      )}

      {!isLoading && !error && rows.length > 0 && (
        <>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            {rows.map((request) => {
              const isPending = request.status === "pending";
              const isBusy = busyId === request.id;
              const isRejecting = rejectingId === request.id;
              const message =
                actionError.id === request.id ? actionError.message : "";

              return (
                <section
                  key={request.id}
                  className={`${CARD} flex flex-col p-6`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-600">
                      {request.typeLabel}
                    </p>
                    <p className="text-[10px] text-neutral-500">
                      {formatSubmitted(request.submittedAt)}
                    </p>
                  </div>

                  <h2 className="mt-4 text-base font-semibold text-neutral-900">
                    {request.title}
                  </h2>
                  <p className="mt-3 text-xs text-neutral-600">
                    Requested by {request.requestedBy}
                    {request.membershipLabel &&
                      ` \u00b7 ${request.membershipLabel}`}
                  </p>

                  {/* [BACKEND -> FRONTEND] Detail rows are prepared by the backend */}
                  <dl className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100">
                    {(request.details || []).map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between gap-4 py-3 text-xs"
                      >
                        <dt className="text-neutral-600">{row.label}</dt>
                        <dd className="text-right font-semibold text-neutral-900">
                          {row.value}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  <div className="mt-auto border-t border-neutral-100 pt-4">
                    {isPending && isRejecting && (
                      <div className="mb-3">
                        <label
                          htmlFor={`reason-${request.id}`}
                          className="sr-only"
                        >
                          Rejection reason
                        </label>
                        <textarea
                          id={`reason-${request.id}`}
                          rows={2}
                          value={reason}
                          onChange={(e) => {
                            setReason(e.target.value);
                            if (message)
                              setActionError({ id: "", message: "" });
                          }}
                          disabled={isBusy}
                          placeholder="Add a reason for rejecting"
                          className="w-full resize-none rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20"
                        />
                      </div>
                    )}

                    {isPending ? (
                      <div className="flex items-center justify-end gap-3">
                        {isRejecting ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingId("");
                                setReason("");
                                setActionError({ id: "", message: "" });
                              }}
                              disabled={isBusy}
                              className="px-3 py-2 text-xs font-medium text-neutral-600 hover:text-neutral-900 disabled:opacity-50 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDecision(request, "reject")}
                              disabled={isBusy}
                              className="px-3 py-2 text-xs font-semibold text-red-700 hover:text-red-800 disabled:opacity-50 cursor-pointer"
                            >
                              {isBusy ? "Saving..." : "Confirm reject"}
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingId(request.id);
                                setReason("");
                                setActionError({ id: "", message: "" });
                              }}
                              disabled={Boolean(busyId)}
                              className="px-3 py-2 text-xs font-semibold text-neutral-900 hover:text-red-700 disabled:opacity-50 cursor-pointer"
                            >
                              Reject
                            </button>
                            {/* Admin actions use the dark button style, per the design system */}
                            <button
                              type="button"
                              onClick={() => handleDecision(request, "accept")}
                              disabled={Boolean(busyId)}
                              className="rounded-lg bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
                            >
                              {isBusy
                                ? "Saving..."
                                : request.type === "add_product"
                                  ? "Accept product"
                                  : "Accept pool"}
                            </button>
                          </>
                        )}
                      </div>
                    ) : (
                      <StatusBadge
                        status={
                          request.status === "accepted"
                            ? "approved"
                            : "rejected"
                        }
                        label={request.statusLabel || request.status}
                      />
                    )}

                    <StatusLine className="mt-2" error={message} />
                  </div>
                </section>
              );
            })}
          </div>

          {/* Footer */}
          <section
            className={`${CARD} mt-5 flex flex-wrap items-center justify-between gap-3 px-6 py-5`}
          >
            <div>
              <p className="text-xs text-neutral-800">
                Showing {rows.length} of {total} {tab} requests
              </p>
              {remaining > 0 && (
                <p className="mt-1 text-[10px] text-neutral-500">
                  {remaining} more{" "}
                  {remaining === 1 ? "request is" : "requests are"}{" "}
                  {tab === "pending" ? "waiting for review" : "not shown"}.
                </p>
              )}
            </div>
            {remaining > 0 && !showAll && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="text-xs font-semibold text-neutral-900 hover:underline underline-offset-2 cursor-pointer"
              >
                View all requests &rarr;
              </button>
            )}
            {showAll && total > 0 && (
              <button
                type="button"
                onClick={() => setShowAll(false)}
                className="text-xs font-semibold text-neutral-900 hover:underline underline-offset-2 cursor-pointer"
              >
                Show fewer
              </button>
            )}
          </section>
        </>
      )}
    </div>
  );
}
