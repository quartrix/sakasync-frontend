import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import StatusLine from "../../components/StatusLine";
import PhotoFrame from "../../components/PhotoFrame";
import DataTable from "../../components/DataTable";
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from "../../components/PageStates";

// Sample application shown ONLY when VITE_USE_SAMPLE_DATA=true.
// The match results here are fake preview values.
const SAMPLE_FARMER = {
  id: "f1",
  fullName: "Maria L. Santos",
  applicationId: "FA-00284",
  address: "San Isidro, Nueva Ecija",
  submittedAt: "2026-12-16T09:15:00",
  status: "pending",
  registryCheck: {
    matched: true,
    title: "Registry match found",
    message: "Checked against the farmer registry.",
    checkedAt: "2026-12-16T09:32:00",
  },
  fields: [
    {
      key: "fullName",
      label: "Full name",
      submitted: "Maria L. Santos",
      registry: "Maria L. Santos",
      matched: true,
    },
    {
      key: "registryId",
      label: "Registry ID",
      submitted: "04-012-001284",
      registry: "04-012-001284",
      matched: true,
    },
    {
      key: "address",
      label: "Address",
      submitted: "San Isidro, Nueva Ecija",
      registry: "San Isidro, Nueva Ecija",
      matched: true,
    },
    {
      key: "birthYear",
      label: "Birth year",
      submitted: "1991",
      registry: "1991",
      matched: true,
    },
  ],
  idDocumentUrl: "",
  selfieUrl: "",
  queue: { position: 1, total: 6, nextId: null },
};

const formatDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
};

const CARD = "rounded-2xl border border-neutral-200 bg-white";

// A TypeError from fetch means the server could not be reached at all
const friendlyError = (err, fallback) =>
  err instanceof TypeError
    ? "Cannot reach the server. Please check your connection and try again."
    : err?.message || fallback;

export default function VerificationDetailPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getAdminFarmer)
  onLoadFarmer,
  // [FRONTEND -> BACKEND] Callback from apiClient.js (decideAdminFarmer)
  onDecide,
  // [FRONTEND -> BACKEND] Callback from apiClient.js (checkAdminFarmerRegistry)
  onCheckRegistry,
}) {
  const navigate = useNavigate();
  const { farmerId } = useParams();

  // [BACKEND -> FRONTEND] One farmer application returned by the backend
  const [farmer, setFarmer] = useState(USE_SAMPLE_DATA ? SAMPLE_FARMER : null);
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadFarmer) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [actionError, setActionError] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [checkError, setCheckError] = useState("");

  const goToList = () => navigate("/admin/verifications");

  // [FRONTEND <-> BACKEND] Fetch one farmer application
  useEffect(() => {
    if (!onLoadFarmer || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const loadFarmer = async () => {
      try {
        setIsLoading(true);
        setError("");
        setNote("");
        setActionError("");

        // [FRONTEND -> BACKEND] GET /api/admin/farmers/:id
        // [BACKEND -> FRONTEND] { id, fullName, applicationId, address, submittedAt, status,
        //   registryCheck: { matched, title, message, checkedAt },
        //   fields: [{ key, label, submitted, registry, matched, matchLabel }],
        //   idDocumentUrl, selfieUrl,
        //   queue: { position, total, nextId },
        //   decision: { status, note, decidedAt } }
        // PROVISIONAL: confirm field names with backend teammate.
        // The registry check, every match result, and the queue position are backend work.
        const data = await onLoadFarmer(farmerId);

        if (!cancelled) {
          const record = data?.farmer || data;
          setFarmer(record && record.id ? record : null);
        }
      } catch (err) {
        if (!cancelled)
          setError(err?.message || "Failed to load this application.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadFarmer();

    return () => {
      cancelled = true;
    };
  }, [onLoadFarmer, farmerId, reloadKey]);

  // After a decision: open the next pending application, or go back to the list
  const goNext = (nextId) => {
    if (nextId) {
      navigate(`/admin/verifications/${nextId}`, { replace: true });
    } else {
      navigate("/admin/verifications", { replace: true });
    }
  };

  const handleDecision = async (decision) => {
    if (isSubmitting || !farmer) return;

    const text = note.trim();
    // Display check only; the backend validates this too

    setActionError("");

    // Design preview (VITE_USE_SAMPLE_DATA=true in .env): nothing is saved
    if (USE_SAMPLE_DATA) {
      goNext(farmer.queue?.nextId);
      return;
    }

    if (!onDecide) {
      setActionError("Verification is not connected to the server yet.");
      return;
    }

    setIsSubmitting(true);
    setIsSlow(false);

    // Free-tier backends can take 30-60s to wake up, so tell the admin it's not frozen
    const slowTimer = setTimeout(() => setIsSlow(true), 4000);

    try {
      // [FRONTEND <-> BACKEND] POST /api/admin/farmers/:id/decision
      // { decision: "approve" | "reject", note }
      // [BACKEND -> FRONTEND] { status, nextId }
      // PROVISIONAL: confirm with backend teammate. The backend saves the decision,
      // updates the farmer's KYC status, and sends the SMS through notification-service.
      const result = await onDecide({
        farmerId: farmer.id,
        decision,
        note: text,
      });
      goNext(result?.nextId ?? farmer.queue?.nextId);
    } catch (err) {
      // [BACKEND -> FRONTEND] e.g. "This application was already reviewed."
      setActionError(
        friendlyError(err, "Could not save the decision. Please try again."),
      );
    } finally {
      clearTimeout(slowTimer);
      setIsSlow(false);
      setIsSubmitting(false);
    }
  };

  // Manual LGU registry check: runs only when the admin clicks the button
  const handleCheckRegistry = async () => {
    if (isChecking || !farmer || USE_SAMPLE_DATA) return;
    if (!onCheckRegistry) {
      setCheckError("The registry check is not connected to the server yet.");
      return;
    }
    setIsChecking(true);
    setCheckError("");
    try {
      // [FRONTEND <-> BACKEND] POST /api/admin/users/:id/registry-check
      const data = await onCheckRegistry(farmer.id);
      if (data && data.id) setFarmer(data);
    } catch (err) {
      setCheckError(
        friendlyError(err, "Could not check the registry. Please try again."),
      );
    } finally {
      setIsChecking(false);
    }
  };

  const isPending = (farmer?.status || "pending") === "pending";
  const check = farmer?.registryCheck;
  const queue = farmer?.queue;
  const decision = farmer?.decision;

  const columns = [
    {
      key: "label",
      header: "Field",
      className: "text-neutral-600",
    },
    {
      key: "submitted",
      header: "Submitted information",
      render: (row) => (
        <span className="text-sm font-semibold text-neutral-900">
          {row.submitted}
        </span>
      ),
    },
    {
      key: "registry",
      header: "Registry record",
      render: (row) => (
        <div>
          <p className="text-sm font-semibold text-neutral-900">
            {row.registry || "No record"}
          </p>
          {/* The result text comes from the backend; this only picks the color */}
          <p
            className={`mt-0.5 text-[10px] ${
              row.matched ? "text-neutral-500" : "font-medium text-amber-700"
            }`}
          >
            {row.matchLabel || (row.matched ? "Matched" : "Not matched")}
          </p>
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8">
      <h1 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] text-[#080808]">
        Registry review
      </h1>
      <p className="mt-1 text-xs text-neutral-600">
        Verify submitted registration data before making a decision.
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 sm:mt-6 sm:gap-4">
        <Link
          to="/admin/verifications"
          className="text-xs font-medium text-neutral-900 hover:underline underline-offset-2"
        >
          &larr; Farmer accounts
        </Link>
        {queue?.position != null && queue?.total != null && (
          <p className="text-[11px] text-neutral-500">
            Application {queue.position} of {queue.total}
          </p>
        )}
      </div>

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner
        message="Sample data (nothing will be saved)"
        className="mt-4"
      />

      {isLoading && <LoadingState message="Loading application..." />}

      {!isLoading && error && (
        <ErrorState
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
          onBack={goToList}
          backLabel="Back to farmer accounts"
        />
      )}

      {!isLoading && !error && !farmer && (
        <EmptyState
          title="Application not found"
          text="It may have been removed or already handled."
          actionLabel="Back to farmer accounts"
          onAction={goToList}
        />
      )}

      {!isLoading && !error && farmer && (
        <div className="mt-5 grid min-w-0 grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          {/* Left column: who + registry result */}
          <div className="space-y-5">
            <section className={`${CARD} p-4 sm:p-6`}>
              <h2 className="text-base font-semibold text-neutral-900">
                {farmer.fullName}
              </h2>
              {farmer.applicationId && (
                <p className="mt-2 text-[11px] text-neutral-500">
                  Member application &middot; {farmer.applicationId}
                </p>
              )}
              <div className="mt-4 border-t border-neutral-100 pt-4">
                {farmer.address && (
                  <p className="text-xs text-neutral-800">{farmer.address}</p>
                )}
                {farmer.submittedAt && (
                  <p className="mt-2 text-[11px] text-neutral-500">
                    Submitted {formatDate(farmer.submittedAt)}
                  </p>
                )}
              </div>
            </section>

            {check && (
              <section className={`${CARD} p-4 sm:p-6`}>
                <p
                  className={`text-[11px] font-semibold ${
                    check.matched || check.checked === false
                      ? "text-neutral-900"
                      : "text-amber-700"
                  }`}
                >
                  {check.title ||
                    (check.matched
                      ? "Registry match found"
                      : "Not in registry")}
                </p>
                <p className="mt-3 text-xs leading-relaxed text-neutral-700">
                  {check.message}
                  {check.checkedAt &&
                    ` Checked ${formatDate(check.checkedAt)} at ${formatTime(check.checkedAt)}.`}
                </p>
                {check.canCheck && (
                  <button
                    type="button"
                    onClick={handleCheckRegistry}
                    disabled={isChecking}
                    className="mt-4 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-900 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isChecking
                      ? "Checking registry..."
                      : check.checked
                        ? "Re-check LGU registry"
                        : "Check LGU registry"}
                  </button>
                )}
                {checkError && (
                  <p role="alert" className="mt-2 text-[11px] text-red-700">
                    {checkError}
                  </p>
                )}
              </section>
            )}

            {(farmer.idDocumentUrl || farmer.selfieUrl) && (
              <section className={`${CARD} p-4 sm:p-6`}>
                <h2 className="text-[11px] font-semibold text-neutral-900">
                  Submitted photos
                </h2>
                <div className="mt-3 space-y-3">
                  {farmer.idDocumentUrl && (
                    <div>
                      <p className="mb-1 text-[10px] text-neutral-500">
                        ID photo
                      </p>
                      <PhotoFrame
                        src={farmer.idDocumentUrl}
                        alt="Submitted ID"
                        className="h-36 w-full rounded-lg"
                      />
                    </div>
                  )}
                  {farmer.selfieUrl && (
                    <div>
                      <p className="mb-1 text-[10px] text-neutral-500">
                        Live selfie
                      </p>
                      <PhotoFrame
                        src={farmer.selfieUrl}
                        alt="Live selfie"
                        className="h-36 w-full rounded-lg"
                      />
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>

          {/* Right column: comparison + decision */}
          <div>
            <section className={`${CARD} min-w-0`}>
              <div className="px-4 pb-4 pt-5 sm:px-6 sm:pt-6">
                <h2 className="text-base font-semibold text-neutral-900">
                  Registration data
                </h2>
                <p className="mt-1 text-xs text-neutral-600">
                  Compare the submitted data with the registry record.
                </p>
              </div>
              <div className="w-full min-w-0 overflow-x-auto">
                <DataTable
                  columns={columns}
                  rows={farmer.fields || []}
                  rowKey={(row) => row.key ?? row.label}
                  emptyMessage="No registration fields to compare."
                />
              </div>
            </section>

            {isPending ? (
              <>
                {/* Decision note */}
                <div className="relative mt-6">
                  <label
                    htmlFor="decision-note"
                    className="absolute -top-2 left-3 bg-[#f7f8f6] px-1 text-[10px] text-neutral-600"
                  >
                    Decision note
                  </label>
                  <textarea
                    id="decision-note"
                    rows={2}
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      if (actionError) setActionError("");
                    }}
                    disabled={isSubmitting}
                    placeholder="Add a note or rejection reason"
                    className="w-full resize-none rounded-lg border border-neutral-300 bg-transparent px-4 py-3 text-base text-neutral-900 placeholder:text-neutral-600 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20"
                  />
                </div>

                <StatusLine
                  className="mt-2"
                  error={actionError}
                  note={
                    isSlow
                      ? "Waking up the server, this can take up to a minute..."
                      : ""
                  }
                />

                <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
                  <button
                    type="button"
                    onClick={() => handleDecision("reject")}
                    disabled={isSubmitting}
                    className="w-full rounded-lg px-4 py-2.5 text-sm font-medium text-red-700 sm:w-auto hover:text-red-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Reject
                  </button>
                  {/* Admin actions use the dark button style, per the design system */}
                  <button
                    type="button"
                    onClick={() => handleDecision("approve")}
                    disabled={isSubmitting}
                    className="w-full rounded-lg bg-black px-5 py-2.5 text-sm font-semibold text-white sm:w-auto hover:bg-neutral-800 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
                  >
                    {isSubmitting ? "Saving..." : "Approve as member"}
                  </button>
                </div>

                <p className="mt-4 text-[11px] text-neutral-500">
                  Approving makes this farmer a member. Rejecting keeps them a
                  non-member and texts them your reason by SMS.
                </p>
              </>
            ) : (
              <section className={`${CARD} mt-5 p-4 sm:mt-6 sm:p-6`}>
                <h2 className="text-sm font-semibold text-neutral-900">
                  {farmer.status === "approved"
                    ? "Approved"
                    : farmer.status === "rejected"
                      ? "Rejected"
                      : "Already reviewed"}
                </h2>
                {decision?.decidedAt && (
                  <p className="mt-1 text-[11px] text-neutral-500">
                    {formatDate(decision.decidedAt)} &middot;{" "}
                    {formatTime(decision.decidedAt)}
                  </p>
                )}
                {decision?.note && (
                  <p className="mt-3 text-xs leading-relaxed text-neutral-700">
                    {decision.note}
                  </p>
                )}
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
