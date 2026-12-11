import { useEffect, useState } from "react";
import { USE_SAMPLE_DATA } from "../../config";
import useGoBack from "../../hooks/useGoBack";
import TopBar from "../../components/TopBar";
import BackButton from "../../components/BackButton";
import SampleBanner from "../../components/SampleBanner";
import StatusLine from "../../components/StatusLine";
import useAccountStatus from "../../hooks/useAccountStatus";
import { VerifiedOnlyNote } from "../../components/VerificationNotice";
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from "../../components/PageStates";

// Sample options shown ONLY when VITE_USE_SAMPLE_DATA=true
const SAMPLE_OPTIONS = { canRequestPool: true };

// A TypeError from fetch means the server could not be reached at all
const friendlyError = (err, fallback) =>
  err instanceof TypeError
    ? "Cannot reach the server. Please check your connection and try again."
    : err?.message || fallback;

export default function RequestPoolPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getPoolRequestOptions)
  onLoadOptions,
  // [FRONTEND -> BACKEND] Callback from apiClient.js (createPoolRequest)
  onSubmit,
}) {
  const goBack = useGoBack("/farmer/equipment");

  // [BACKEND -> FRONTEND] { canRequestPool }
  const [options, setOptions] = useState(
    USE_SAMPLE_DATA ? SAMPLE_OPTIONS : null,
  );
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadOptions) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [formError, setFormError] = useState("");
  const [sent, setSent] = useState(false);

  // [FRONTEND <-> BACKEND] Ask the backend whether this account may request a pool
  useEffect(() => {
    if (!onLoadOptions || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const load = async () => {
      try {
        setIsLoading(true);
        setError("");

        // [FRONTEND -> BACKEND] GET /api/pools/request-options
        // [BACKEND -> FRONTEND] { canRequestPool }
        // PROVISIONAL: confirm with backend teammate.
        // Only members can request a pool. The backend decides this and rejects
        // non-members on submit as well; hiding things here is not security.
        const data = await onLoadOptions();
        if (!cancelled) setOptions(data || null);
      } catch (err) {
        if (!cancelled) setError(err?.message || "Failed to load this page.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [onLoadOptions, reloadKey]);

  const { isVerified } = useAccountStatus();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || !isVerified) return;

    // Display check only; the backend validates it again
    const productName = name.trim();
    if (!productName) {
      setFormError("Please enter the product name.");
      return;
    }
    setFormError("");

    // Design preview (VITE_USE_SAMPLE_DATA=true in .env): nothing is sent
    if (USE_SAMPLE_DATA) {
      setSent(true);
      return;
    }

    if (!onSubmit) {
      setFormError("Requests are not connected to the server yet.");
      return;
    }

    setIsSubmitting(true);
    setIsSlow(false);

    // Free-tier backends can take 30-60s to wake up, so tell the user it's not frozen
    const slowTimer = setTimeout(() => setIsSlow(true), 4000);

    try {
      // [FRONTEND <-> BACKEND] POST /api/pools/requests  { name }
      // [BACKEND -> FRONTEND] { id, status }
      // PROVISIONAL: confirm with backend teammate. The backend checks the farmer is a
      // member and saves the request as pending. The admin sets quantity, price,
      // closing date and supplier later.
      await onSubmit({ name: productName });
      setSent(true);
    } catch (err) {
      // [BACKEND -> FRONTEND] e.g. "Only members can request a pool."
      setFormError(
        friendlyError(err, "Could not send the request. Please try again."),
      );
    } finally {
      clearTimeout(slowTimer);
      setIsSlow(false);
      setIsSubmitting(false);
    }
  };

  const canRequest = options?.canRequestPool !== false;

  return (
    <div className="min-h-dvh bg-white md:bg-[#f7f8f6] text-[#080808] flex flex-col">
      <TopBar
        onBrandClick={() => goBack()}
        actionLabel="Back to explore"
        onAction={goBack}
      />

      <main className="flex-1 flex md:items-start justify-center px-5 pt-5 pb-10 md:py-8">
        <div className="w-full max-w-md md:max-w-xl md:rounded-[28px] md:border md:border-neutral-200 md:bg-white md:p-8 md:shadow-sm">
          <div className="mb-5 md:hidden">
            <BackButton onClick={goBack} label="Back to explore" />
          </div>

          <h1 className="text-[26px] sm:text-[28px] font-bold tracking-[-0.02em] text-[#080808]">
            Request a pool
          </h1>
          <p className="mt-1.5 text-sm text-[#60605d]">
            Members can suggest a product for a new bulk-buy pool. The
            cooperative sets the quantity, price and closing date.
          </p>

          <SampleBanner
            message="Sample data (nothing will be sent)"
            className="mt-4"
          />

          {isLoading && <LoadingState message="Loading..." />}

          {!isLoading && error && (
            <ErrorState
              message={error}
              onRetry={() => setReloadKey((key) => key + 1)}
              onBack={goBack}
              backLabel="Back to explore"
            />
          )}

          {!isLoading && !error && !canRequest && (
            <EmptyState
              title="Only members can request a pool"
              text="Your account is not a member yet. Ask your cooperative office about membership."
              actionLabel="Back to explore"
              onAction={goBack}
            />
          )}

          {!isLoading && !error && canRequest && sent && (
            <EmptyState
              title="Request sent"
              text="The admin will review your request. You'll be notified when it is decided."
              actionLabel="Back to explore"
              onAction={goBack}
            />
          )}

          {!isLoading && !error && canRequest && !sent && (
            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="rp-name"
                  className="block text-sm font-semibold text-neutral-900 mb-1.5"
                >
                  Product name
                </label>
                <input
                  id="rp-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (formError) setFormError("");
                  }}
                  disabled={isSubmitting}
                  placeholder="Example: Organic fertilizer"
                  className="w-full h-12 px-4 rounded-xl border border-neutral-200 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36] transition"
                />
              </div>

              {/* Always rendered so the form doesn't jump when a message appears */}
              <StatusLine
                error={formError}
                note={
                  isSlow
                    ? "Waking up the server, this can take up to a minute..."
                    : ""
                }
              />

              <button
                type="submit"
                disabled={isSubmitting || !isVerified}
                className="w-full h-12 rounded-full bg-[#91f59a] hover:bg-[#7ce989] text-[15px] font-semibold text-black active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
              >
                {isSubmitting ? "Sending..." : "Send request"}
              </button>
              {!isVerified && <VerifiedOnlyNote />}
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
