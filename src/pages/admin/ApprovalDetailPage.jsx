import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import StatusLine from "../../components/StatusLine";
import StatusBadge from "../../components/StatusBadge";
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from "../../components/PageStates";
import { formatDayRange, formatPesoWhole } from "../../utils/format";

// Sample request shown ONLY when VITE_USE_SAMPLE_DATA=true.
// The checks and totals here are fake preview values.
const SAMPLE_RESERVATION = {
  id: "r1",
  requestCode: "RS-00418",
  status: "pending",
  equipmentName: "New Holland tractor",
  equipmentRecordId: "EQ-001",
  availabilityNote: "Available for requested dates",
  startDate: "2026-12-18",
  endDate: "2026-12-19",
  durationDays: 2,
  rateLabel: "Non-member rate",
  ratePerDay: 3000,
  totalPrice: 6000,
  requester: {
    fullName: "Pedro Ramos",
    membershipLabel: "Non-member",
    address: "San Isidro",
    submittedAt: "2026-12-06T10:20:00",
  },
  checksTitle: "Non-member request",
  checks: [
    { label: "No conflicting reservations", passed: true },
    { label: "Equipment is operational", passed: true },
    { label: "Non-member eligibility confirmed", passed: true },
  ],
  queue: { nextId: null },
};

const CARD = "rounded-2xl border border-neutral-200 bg-white";

// "6 Dec, 10:20 AM" (display only)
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

function DetailRow({ label, value, strong = false }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <span
        className={
          strong ? "text-base font-semibold" : "text-sm text-neutral-700"
        }
      >
        {label}
      </span>
      <span
        className={`text-right ${
          strong ? "text-base font-semibold" : "text-sm font-semibold"
        } text-neutral-900`}
      >
        {value}
      </span>
    </div>
  );
}

export default function ApprovalDetailPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getAdminReservation)
  onLoadReservation,
  // [FRONTEND -> BACKEND] Callback from apiClient.js (decideAdminReservation)
  onDecide,
}) {
  const navigate = useNavigate();
  const { reservationId } = useParams();

  // [BACKEND -> FRONTEND] One reservation request returned by the backend
  const [reservation, setReservation] = useState(
    USE_SAMPLE_DATA ? SAMPLE_RESERVATION : null,
  );
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadReservation) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [actionError, setActionError] = useState("");

  const goToList = () => navigate("/admin/reservations");

  // [FRONTEND <-> BACKEND] Fetch one reservation request
  useEffect(() => {
    if (!onLoadReservation || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const load = async () => {
      try {
        setIsLoading(true);
        setError("");
        setNote("");
        setActionError("");

        // [FRONTEND -> BACKEND] GET /api/admin/reservations/:id
        // [BACKEND -> FRONTEND] { id, requestCode, status, equipmentName, equipmentRecordId,
        //   availabilityNote, startDate, endDate, durationDays, rateLabel, ratePerDay,
        //   totalPrice, requester: { fullName, membershipLabel, address, submittedAt },
        //   checksTitle, checks: [{ label, passed }], queue: { nextId },
        //   decision: { status, note, decidedAt } }
        // PROVISIONAL: confirm field names with backend teammate.
        // Availability, the checklist, the rate, the day count and the total are backend work.
        const data = await onLoadReservation(reservationId);

        if (!cancelled) {
          const record = data?.reservation || data;
          setReservation(record && record.id ? record : null);
        }
      } catch (err) {
        if (!cancelled)
          setError(err?.message || "Failed to load this request.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [onLoadReservation, reservationId, reloadKey]);

  // After a decision: open the next request to review, or go back to the list
  const goNext = (nextId) => {
    if (nextId) {
      navigate(`/admin/reservations/${nextId}`, { replace: true });
    } else {
      navigate("/admin/reservations", { replace: true });
    }
  };

  const handleDecision = async (decision) => {
    if (isSubmitting || !reservation) return;

    const text = note.trim();
    // Display check only; the backend validates this too
    if (decision === "reject" && !text) {
      setActionError("Please add a reason before rejecting.");
      return;
    }
    setActionError("");

    // Design preview (VITE_USE_SAMPLE_DATA=true in .env): nothing is saved
    if (USE_SAMPLE_DATA) {
      goNext(reservation.queue?.nextId);
      return;
    }

    if (!onDecide) {
      setActionError("Decisions are not connected to the server yet.");
      return;
    }

    setIsSubmitting(true);
    setIsSlow(false);

    // Free-tier backends can take 30-60s to wake up, so tell the admin it's not frozen
    const slowTimer = setTimeout(() => setIsSlow(true), 4000);

    try {
      // [FRONTEND <-> BACKEND] POST /api/admin/reservations/:id/decision
      // { decision: "approve" | "reject", note }
      // [BACKEND -> FRONTEND] { status, nextId }
      // PROVISIONAL: confirm with backend teammate. The backend re-checks availability,
      // saves the decision, writes the audit log, and publishes the event so
      // notification-service sends the SMS to the farmer.
      const result = await onDecide({
        reservationId: reservation.id,
        decision,
        note: text,
      });
      goNext(result?.nextId ?? reservation.queue?.nextId);
    } catch (err) {
      // [BACKEND -> FRONTEND] e.g. "These dates were just taken."
      setActionError(
        friendlyError(err, "Could not save the decision. Please try again."),
      );
    } finally {
      clearTimeout(slowTimer);
      setIsSlow(false);
      setIsSubmitting(false);
    }
  };

  const isPending = (reservation?.status || "pending") === "pending";
  const requester = reservation?.requester;
  const decision = reservation?.decision;

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8">
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[#080808]">
        Review reservation
      </h1>
      <p className="mt-1 text-xs text-neutral-600">
        Confirm availability and cooperative policy before approval.
      </p>

      <div className="mt-6 flex items-center justify-between gap-4">
        <Link
          to="/admin/reservations"
          className="text-xs font-medium text-neutral-900 hover:underline underline-offset-2"
        >
          &larr; Reservations
        </Link>
        {reservation?.requestCode && (
          <p className="text-[11px] text-neutral-500">
            {reservation.requestCode}
          </p>
        )}
      </div>

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner
        message="Sample data (nothing will be saved)"
        className="mt-4"
      />

      {isLoading && <LoadingState message="Loading request..." />}

      {!isLoading && error && (
        <ErrorState
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
          onBack={goToList}
          backLabel="Back to reservations"
        />
      )}

      {!isLoading && !error && !reservation && (
        <EmptyState
          title="Request not found"
          text="It may have been removed or already handled."
          actionLabel="Back to reservations"
          onAction={goToList}
        />
      )}

      {!isLoading && !error && reservation && (
        <>
          <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1.7fr_1fr]">
            {/* Left column: what was requested */}
            <div>
              <section className={`${CARD} p-6`}>
                <h2 className="text-base font-semibold text-neutral-900">
                  {reservation.equipmentName}
                </h2>
                <p className="mt-3 text-xs text-neutral-600">
                  {[reservation.equipmentRecordId, reservation.availabilityNote]
                    .filter(Boolean)
                    .join(" \u00b7 ")}
                </p>

                {/* [BACKEND -> FRONTEND] Dates, duration, rate and total from the backend */}
                <div className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100">
                  <DetailRow
                    label="Rental dates"
                    value={formatDayRange(
                      reservation.startDate,
                      reservation.endDate,
                      true,
                    )}
                  />
                  <DetailRow
                    label="Duration"
                    value={
                      reservation.durationDays != null
                        ? `${reservation.durationDays} ${
                            reservation.durationDays === 1 ? "day" : "days"
                          }`
                        : ""
                    }
                  />
                  <DetailRow
                    label={reservation.rateLabel || "Rate"}
                    value={
                      reservation.ratePerDay != null
                        ? `${formatPesoWhole(reservation.ratePerDay)} / day`
                        : ""
                    }
                  />
                </div>
                <div className="border-t border-neutral-100">
                  <DetailRow
                    strong
                    label="Total rental"
                    value={
                      reservation.totalPrice != null
                        ? formatPesoWhole(reservation.totalPrice)
                        : ""
                    }
                  />
                </div>
              </section>

              {isPending && (
                <div className="relative mt-6">
                  <label
                    htmlFor="reservation-note"
                    className="absolute -top-2 left-3 bg-[#f7f8f6] px-1 text-[10px] text-neutral-600"
                  >
                    Decision note
                  </label>
                  <textarea
                    id="reservation-note"
                    rows={2}
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      if (actionError) setActionError("");
                    }}
                    disabled={isSubmitting}
                    placeholder="Add a decision note or rejection reason"
                    className="w-full resize-none rounded-lg border border-neutral-300 bg-transparent px-4 py-3 text-base text-neutral-900 placeholder:text-neutral-600 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20"
                  />
                </div>
              )}
            </div>

            {/* Right column: who + checklist */}
            <div className="space-y-5">
              {requester && (
                <section className={`${CARD} p-6`}>
                  <h2 className="text-base font-semibold text-neutral-900">
                    {requester.fullName}
                  </h2>
                  {requester.membershipLabel && (
                    <div className="mt-3">
                      <StatusBadge
                        status="neutral"
                        label={requester.membershipLabel}
                      />
                    </div>
                  )}
                  {requester.address && (
                    <p className="mt-3 text-xs text-neutral-800">
                      {requester.address}
                    </p>
                  )}
                  {requester.submittedAt && (
                    <p className="mt-2 text-[11px] text-neutral-500">
                      Submitted {formatSubmitted(requester.submittedAt)}
                    </p>
                  )}
                </section>
              )}

              {(reservation.checks || []).length > 0 && (
                <section className={`${CARD} p-6`}>
                  <h2 className="text-base font-semibold text-neutral-900">
                    Confirm before approval
                  </h2>
                  {reservation.checksTitle && (
                    <p className="mt-2 text-[11px] text-neutral-500">
                      {reservation.checksTitle}
                    </p>
                  )}
                  {/* [BACKEND -> FRONTEND] Each check is decided by the backend */}
                  <ul className="mt-3 space-y-2">
                    {reservation.checks.map((check) => (
                      <li
                        key={check.label}
                        className={`flex items-start gap-2 text-sm ${
                          check.passed
                            ? "text-neutral-900"
                            : "font-medium text-amber-700"
                        }`}
                      >
                        <span aria-hidden="true">
                          {check.passed ? "\u2713" : "\u2717"}
                        </span>
                        <span>
                          {check.label}
                          <span className="sr-only">
                            {check.passed ? " (passed)" : " (not passed)"}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </div>

          {/* Decision bar */}
          <section className={`${CARD} mt-6 p-6`}>
            {isPending ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-neutral-700">
                    The farmer will be notified and this decision will be
                    logged.
                  </p>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleDecision("reject")}
                      disabled={isSubmitting}
                      className="px-4 py-2.5 text-xs font-semibold text-neutral-900 hover:text-red-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Reject request
                    </button>
                    {/* Admin actions use the dark button style, per the design system */}
                    <button
                      type="button"
                      onClick={() => handleDecision("approve")}
                      disabled={isSubmitting}
                      className="rounded-lg bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      {isSubmitting ? "Saving..." : "Approve request"}
                    </button>
                  </div>
                </div>
                <StatusLine
                  className="mt-3"
                  error={actionError}
                  note={
                    isSlow
                      ? "Waking up the server, this can take up to a minute..."
                      : ""
                  }
                />
              </>
            ) : (
              <div>
                <h2 className="text-sm font-semibold text-neutral-900">
                  {reservation.status === "approved"
                    ? "Approved"
                    : reservation.status === "rejected"
                      ? "Rejected"
                      : "Already processed"}
                </h2>
                {decision?.decidedAt && (
                  <p className="mt-1 text-[11px] text-neutral-500">
                    {formatSubmitted(decision.decidedAt)}
                  </p>
                )}
                {decision?.note && (
                  <p className="mt-3 text-xs leading-relaxed text-neutral-700">
                    {decision.note}
                  </p>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
