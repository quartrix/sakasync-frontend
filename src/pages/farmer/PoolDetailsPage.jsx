import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import useGoBack from "../../hooks/useGoBack";
import PoolProgress from "../../components/PoolProgress";
import TopBar from "../../components/TopBar";
import BackButton from "../../components/BackButton";
import PhotoFrame from "../../components/PhotoFrame";
import SampleBanner from "../../components/SampleBanner";
import StatusLine from "../../components/StatusLine";
import useAccountStatus from "../../hooks/useAccountStatus";
import { VerifiedOnlyNote } from "../../components/VerificationNotice";
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from "../../components/PageStates";
import { formatDay, formatPeso, formatPesoWhole } from "../../utils/format";

// Sample pool shown ONLY when VITE_USE_SAMPLE_DATA=true
const SAMPLE_POOL = {
  id: "sample-1",
  name: "Rice Saplings",
  unit: "kg",
  unitLabel: "kilograms",
  pricePerUnit: 10,
  closesAt: "2026-11-30",
  currentQuantity: 123,
  targetQuantity: 300,
  percent: 41,
  remainingQuantity: 177,
  minOrder: 25,
  orderStep: 25,
  maxOrder: 177,
  organizerName: "Aims Agriculture Cooperative",
  organizerLocation: "Cararayan, Naga City",
  imageUrl: "",
  isOpen: true,
};

// Preview-only quote. In real mode the quote ALWAYS comes from the backend.
const makeSampleQuote = (pool, quantity) => ({
  totalPrice: pool.pricePerUnit * quantity,
});

// A TypeError from fetch means the server could not be reached at all
const friendlyError = (err, fallback) =>
  err instanceof TypeError
    ? "Cannot reach the server. Please check your connection and try again."
    : err?.message || fallback;

export default function PoolDetailsPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getPoolDetail)
  onLoadPoolDetail,
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getPoolQuote)
  onGetQuote,
  // [FRONTEND -> BACKEND] Callback from apiClient.js (joinPool)
  onJoinPool,
}) {
  const navigate = useNavigate();

  const goBack = useGoBack("/farmer/equipment");

  const { poolId } = useParams();

  // [BACKEND -> FRONTEND] Pool details returned by the backend
  const [pool, setPool] = useState(USE_SAMPLE_DATA ? SAMPLE_POOL : null);
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadPoolDetail) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [quantity, setQuantity] = useState(
    USE_SAMPLE_DATA ? SAMPLE_POOL.minOrder : 0,
  );

  // [BACKEND -> FRONTEND] Quote: { totalPrice }
  const [quote, setQuote] = useState(null);
  const [isQuoting, setIsQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [quoteReloadKey, setQuoteReloadKey] = useState(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [joinError, setJoinError] = useState("");

  // [FRONTEND <-> BACKEND] Fetch one bulk pool by id
  useEffect(() => {
    if (!onLoadPoolDetail || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const loadPool = async () => {
      try {
        setIsLoading(true);
        setError("");

        const data = await onLoadPoolDetail(poolId);

        if (!cancelled) {
          // [BACKEND -> FRONTEND]
          // Expected: { id, name, unit, unitLabel, pricePerUnit, closesAt,
          //   currentQuantity, targetQuantity, percent, remainingQuantity,
          //   minOrder, orderStep, maxOrder, organizerName, organizerLocation,
          //   imageUrl, isOpen }
          // PROVISIONAL: confirm field names with backend teammate.
          // Progress, percent and remaining are all computed by the backend.
          const record = data?.pool || data;
          if (record && record.id) {
            setPool(record);
            setQuantity(
              Number(record.minOrder) || Number(record.orderStep) || 1,
            );
          } else {
            setPool(null);
          }
        }
      } catch (err) {
        if (!cancelled)
          setError(err?.message || "Failed to load this bulk order.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadPool();

    return () => {
      cancelled = true;
    };
  }, [onLoadPoolDetail, poolId, reloadKey]);

  // [FRONTEND <-> BACKEND] Ask the backend for the order total whenever the quantity changes
  useEffect(() => {
    if (!pool || !quantity) return;

    if (USE_SAMPLE_DATA) {
      setQuote(makeSampleQuote(pool, quantity));
      return;
    }

    if (!onGetQuote) {
      setQuoteError("Pricing is not connected to the server yet.");
      return;
    }

    let cancelled = false;
    setIsQuoting(true);
    setQuote(null);
    setQuoteError("");

    // [FRONTEND -> BACKEND] POST /api/pools/quote  { poolId, quantity }
    // [BACKEND -> FRONTEND] { totalPrice }
    // PROVISIONAL: confirm with backend teammate. The total is backend-owned.
    onGetQuote({ poolId: pool.id, quantity })
      .then((result) => {
        if (!cancelled) setQuote(result);
      })
      .catch((err) => {
        if (!cancelled) {
          setQuoteError(
            friendlyError(err, "Could not get the price. Please try again."),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsQuoting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pool, quantity, onGetQuote, quoteReloadKey]);

  const handleBack = () => goBack();

  // Stepper limits come from the backend; the backend validates again on join
  const step = Number(pool?.orderStep) || 1;
  const minQuantity = Number(pool?.minOrder) || step;
  const maxQuantity = pool?.maxOrder != null ? Number(pool.maxOrder) : Infinity;
  const canDecrease = quantity - step >= minQuantity;
  const canIncrease = quantity + step <= maxQuantity;

  const { isVerified } = useAccountStatus();

  const handleJoin = async () => {
    if (!isVerified) return;
    if (isSubmitting || isQuoting || !pool || !quote) return;
    setJoinError("");

    // Design preview (VITE_USE_SAMPLE_DATA=true in .env): nothing is saved.
    // These "after joining" numbers are fake preview data only.
    if (USE_SAMPLE_DATA) {
      navigate("/farmer/pool-joined", {
        replace: true,
        state: {
          pool,
          quantity,
          totalPrice: quote.totalPrice,
          poolStatus: {
            currentQuantity: pool.currentQuantity + quantity,
            targetQuantity: pool.targetQuantity,
            percent: 49,
          },
        },
      });
      return;
    }

    if (!onJoinPool) {
      setJoinError("Joining is not connected to the server yet.");
      return;
    }

    setIsSubmitting(true);
    setIsSlow(false);

    // Free-tier backends can take 30-60s to wake up, so tell the user it's not frozen
    const slowTimer = setTimeout(() => setIsSlow(true), 4000);

    try {
      // [FRONTEND <-> BACKEND] POST /api/pools/join  { poolId, quantity }
      // [BACKEND -> FRONTEND] { id, status, totalPrice,
      //   pool: { currentQuantity, targetQuantity, percent } }
      // PROVISIONAL: confirm with backend teammate. The backend re-checks that the
      // pool is open and recomputes the price; the total shown here is never trusted.
      const result = await onJoinPool({ poolId: pool.id, quantity });

      navigate("/farmer/pool-joined", {
        replace: true,
        state: {
          pool,
          quantity,
          totalPrice: result?.totalPrice ?? quote.totalPrice,
          poolStatus: result?.pool || {
            currentQuantity: pool.currentQuantity,
            targetQuantity: pool.targetQuantity,
            percent: pool.percent,
          },
        },
      });
    } catch (err) {
      // [BACKEND -> FRONTEND] e.g. "This bulk order is already full."
      setJoinError(
        friendlyError(err, "Could not join this bulk order. Please try again."),
      );
    } finally {
      clearTimeout(slowTimer);
      setIsSlow(false);
      setIsSubmitting(false);
    }
  };

  const isOpen = pool?.isOpen !== false;
  const problem =
    joinError || quoteError || (!isOpen ? "This bulk order is closed." : "");

  // Total + Join, shown in the sticky bottom bar (phone/tablet) or the side panel (desktop)
  const joinBar = pool && (
    <>
      <p className="text-lg font-bold text-neutral-900 underline underline-offset-2">
        {isQuoting
          ? "Updating..."
          : quote
            ? formatPeso(quote.totalPrice)
            : ""}
      </p>
      <p className="text-xs text-neutral-500">
        {quantity} {pool.unit} &times;{" "}
        {formatPesoWhole(pool.pricePerUnit)}
      </p>

      {/* Always rendered so the bar doesn't jump when a message appears */}
      <div className="mt-1 flex items-center gap-2">
        <StatusLine
          error={problem}
          note={
            isSlow
              ? "Waking up the server, this can take up to a minute..."
              : ""
          }
        />
        {quoteError && (
          <button
            type="button"
            onClick={() => setQuoteReloadKey((key) => key + 1)}
            className="shrink-0 text-xs font-medium text-red-600 underline underline-offset-2 cursor-pointer"
          >
            Try again
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={handleJoin}
        disabled={
          isSubmitting || isQuoting || !quote || !isOpen || !isVerified
        }
        className="mt-1 h-12 w-full rounded-full bg-[#91f59a] text-[15px] font-semibold text-black hover:bg-[#7ce989] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
      >
        {isSubmitting ? "Joining..." : "Join bulk order"}
      </button>
      {!isVerified && <VerifiedOnlyNote className="mt-2" />}
    </>
  );

  return (
    <div className="min-h-dvh bg-white md:bg-[#f7f8f6] text-[#080808] flex flex-col">
      <TopBar
        onBrandClick={handleBack}
        actionLabel="Back to explore"
        onAction={handleBack}
      />

      <main className="flex-1 flex justify-center md:items-start md:py-6">
        <div className="relative flex w-full max-w-md flex-col bg-white md:max-w-xl md:rounded-[28px] md:border md:border-neutral-200 md:shadow-sm lg:max-w-5xl lg:border-0 lg:bg-transparent lg:px-8 lg:shadow-none">
          {isLoading && <LoadingState message="Loading bulk order..." />}

          {!isLoading && error && (
            <ErrorState
              message={error}
              onRetry={() => setReloadKey((key) => key + 1)}
              onBack={handleBack}
              backLabel="Back to explore"
            />
          )}

          {!isLoading && !error && !pool && (
            <EmptyState
              title="Bulk order not found"
              text="This bulk order may have closed or been removed."
              actionLabel="Back to explore"
              onAction={handleBack}
            />
          )}

          {!isLoading && !error && pool && (
            <>
              <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
              <div className="lg:overflow-hidden lg:rounded-[28px] lg:border lg:border-neutral-200 lg:bg-white">
              {/* Photo Hero */}
              <PhotoFrame
                src={pool.imageUrl}
                alt={pool.name}
                className="h-56 md:h-72 md:rounded-t-[28px] lg:h-96 lg:rounded-none"
              >
                <BackButton
                  variant="overlay"
                  onClick={handleBack}
                  label="Back to explore"
                  className="absolute left-4 top-4 md:hidden"
                />
              </PhotoFrame>

              {/* Content Card */}
              <div className="relative -mt-6 flex-1 rounded-t-3xl bg-white px-5 pb-6 pt-6 lg:mt-0 lg:rounded-none lg:px-8 lg:pb-8">
                <SampleBanner message="Sample data (nothing will be saved)" />

                {/* Title */}
                <div className="text-center">
                  <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#080808] lg:text-[28px]">
                    {pool.name}
                  </h1>
                  <p className="mt-1 text-lg font-semibold text-neutral-900">
                    {formatPesoWhole(pool.pricePerUnit)} / {pool.unit}
                  </p>
                  {pool.closesAt && (
                    <p className="mt-1 text-xs text-neutral-600 lg:text-sm">
                      Open until {formatDay(pool.closesAt)}
                    </p>
                  )}
                </div>

                {/* [BACKEND -> FRONTEND] Group progress (all numbers from the backend) */}
                <PoolProgress
                  className="mt-5"
                  currentQuantity={pool.currentQuantity}
                  targetQuantity={pool.targetQuantity}
                  percent={pool.percent}
                  unit={pool.unit}
                >
                  {pool.remainingQuantity != null && (
                    <p className="mt-3 text-xs text-neutral-500">
                      {pool.remainingQuantity}
                      {pool.unit} more to reach the group target
                    </p>
                  )}
                </PoolProgress>

                {/* Organizer */}
                {pool.organizerName && (
                  <div className="mt-5 border-b border-neutral-200 pb-4 lg:border-b-0 lg:pb-0">
                    <p className="text-xs text-neutral-500">Organized by</p>
                    <p className="mt-1 text-xs font-semibold text-neutral-900 lg:text-sm">
                      {pool.organizerName}
                    </p>
                    {pool.organizerLocation && (
                      <p className="mt-0.5 text-xs text-neutral-500">
                        {pool.organizerLocation}
                      </p>
                    )}
                  </div>
                )}

              </div>
              </div>

              {/* Booking panel: quantity (+ total and Join on desktop) */}
              <aside className="px-5 lg:sticky lg:top-6 lg:rounded-[28px] lg:border lg:border-neutral-200 lg:bg-white lg:p-6">
                <div className="flex items-center justify-between gap-4 pb-6 lg:pb-0">
                  <div>
                    <p className="text-xs font-semibold text-neutral-900">
                      Your quantity
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      {pool.unitLabel
                        ? `In ${pool.unitLabel}`
                        : `In ${pool.unit}`}
                    </p>
                  </div>

                  <div className="flex items-center rounded-full border border-neutral-300">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q - step)}
                      disabled={!canDecrease || isSubmitting}
                      aria-label="Decrease quantity"
                      className="flex h-10 w-10 items-center justify-center text-lg disabled:text-neutral-300 disabled:cursor-not-allowed cursor-pointer"
                    >
                      &minus;
                    </button>
                    <span className="min-w-14 text-center text-sm font-medium tabular-nums">
                      {quantity} {pool.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + step)}
                      disabled={!canIncrease || isSubmitting}
                      aria-label="Increase quantity"
                      className="flex h-10 w-10 items-center justify-center text-lg disabled:text-neutral-300 disabled:cursor-not-allowed cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="mt-5 hidden border-t border-neutral-200 pt-4 lg:block">
                  {joinBar}
                </div>
              </aside>
              </div>

              {/* Total + Join: sticks to the bottom of the screen on phones/tablets (desktop shows it in the side panel) */}
              <div className="sticky bottom-0 z-10 border-t border-neutral-200 bg-white px-5 pb-4 pt-3 md:rounded-b-[28px] lg:hidden">
                {joinBar}
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
