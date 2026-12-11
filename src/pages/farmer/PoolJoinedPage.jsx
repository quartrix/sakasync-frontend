import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import joinedIcon from "../../assets/success-icon.png"; // <- change to your icon file
import PoolProgress from "../../components/PoolProgress";
import TopBar from "../../components/TopBar";
import PhotoFrame from "../../components/PhotoFrame";
import SampleBanner from "../../components/SampleBanner";
import { EmptyState } from "../../components/PageStates";
import { CloseIcon } from "../../components/Icons";
import { formatDay, formatPeso, formatPesoWhole } from "../../utils/format";

export default function PoolJoinedPage() {
  const navigate = useNavigate();
  const location = useLocation();

  // Set by PoolDetailsPage after the backend accepted the join request.
  // [BACKEND -> FRONTEND] { pool, quantity, totalPrice, poolStatus: { currentQuantity, targetQuantity, percent } }
  const joined = location.state;
  const pool = joined?.pool;
  const poolStatus = joined?.poolStatus;

  // The success modal opens first; the X reveals the confirmation page
  const [showModal, setShowModal] = useState(true);

  // Close the modal with the Escape key
  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (e) => e.key === "Escape" && setShowModal(false);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showModal]);

  const goExplore = () => navigate("/farmer/equipment", { replace: true });
  const goToOrders = () => navigate("/farmer/reservations");

  // Nothing to show (opened directly or after a refresh)
  if (!joined || !pool) {
    return (
      <div className="min-h-dvh bg-white md:bg-[#f7f8f6] text-[#080808] flex flex-col">
        <EmptyState
          title="Nothing to show"
          text="Join a bulk order first and your confirmation will appear here."
          actionLabel="Back to explore"
          onAction={goExplore}
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-white md:bg-[#f7f8f6] text-[#080808] flex flex-col">
      <TopBar onBrandClick={goExplore} />

      <main className="flex-1 flex justify-center md:items-start md:py-6">
        <div className="relative w-full max-w-md bg-white px-5 pb-6 pt-4 md:max-w-xl md:rounded-[28px] md:border md:border-[#1b1b1b] md:p-8 md:shadow-sm">
          {/* Close */}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={goExplore}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center text-neutral-700 hover:text-black cursor-pointer"
            >
              <CloseIcon />
            </button>
          </div>

          {/* Heading */}
          <div className="flex flex-col items-center text-center">
            <img src={joinedIcon} alt="" className="h-14 w-14 object-contain" />
            <h1 className="mt-3 text-[24px] font-semibold leading-tight tracking-[-0.02em] text-[#080808]">
              You&rsquo;ve joined the
              <br />
              bulk order!
            </h1>
            <p className="mt-3 max-w-[260px] text-xs leading-relaxed text-neutral-500">
              Your {joined.quantity} {pool.unit} share has been added.
              You&rsquo;re one step closer to the group target.
            </p>
          </div>

          <SampleBanner
            message="Sample data (nothing was saved)"
            className="mt-4"
          />

          {/* Order summary */}
          <div className="mt-5 rounded-2xl border border-neutral-200 p-4">
            <div className="flex items-center gap-3">
              <PhotoFrame
                src={pool.imageUrl}
                alt={pool.name}
                className="h-14 w-14 shrink-0 rounded-lg"
              />
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-neutral-900">
                  {pool.name}
                </p>
                <p className="text-xs text-neutral-500">
                  {joined.quantity} {pool.unit} &times;{" "}
                  {formatPesoWhole(pool.pricePerUnit)} / {pool.unit}
                </p>
              </div>
            </div>

            {/* [BACKEND -> FRONTEND] Order total */}
            <div className="mt-3 flex items-center justify-between border-t border-neutral-200 pt-3">
              <span className="text-xs text-neutral-700">Order total</span>
              <span className="text-lg font-bold text-neutral-900">
                {formatPeso(joined.totalPrice)}
              </span>
            </div>

            {pool.organizerName && (
              <div className="mt-3 border-t border-neutral-200 pt-3">
                <p className="text-xs font-semibold text-neutral-900">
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

          {/* [BACKEND -> FRONTEND] Group progress after joining */}
          {poolStatus && (
            <PoolProgress
              className="mt-4"
              currentQuantity={poolStatus.currentQuantity}
              targetQuantity={poolStatus.targetQuantity}
              percent={poolStatus.percent}
              unit={pool.unit}
            >
              {pool.closesAt && (
                <p className="mt-3 text-xs font-semibold text-neutral-900">
                  Open until {formatDay(pool.closesAt)}
                </p>
              )}
              <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                We&rsquo;ll notify you when the target is reached and pickup
                details are ready.
              </p>
            </PoolProgress>
          )}

          {/* Actions */}
          <button
            type="button"
            onClick={goToOrders}
            className="mt-5 h-12 w-full rounded-full bg-[#91f59a] text-[15px] font-semibold text-black hover:bg-[#7ce989] active:scale-[0.99] transition cursor-pointer"
          >
            View bulk order
          </button>
          <button
            type="button"
            onClick={goExplore}
            className="mt-3 h-10 w-full text-sm font-semibold text-neutral-900 hover:text-neutral-600 cursor-pointer"
          >
            Back to explore
          </button>
        </div>
      </main>

      {/* Success modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-5"
          onClick={() => setShowModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pool-success-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white px-5 pb-5 pt-5 shadow-xl"
          >
            <div className="flex items-center justify-between gap-3">
              <h2
                id="pool-success-title"
                className="flex-1 text-center text-lg font-semibold text-neutral-900"
              >
                Your request is successful!
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close"
                className="flex h-8 w-8 shrink-0 items-center justify-center text-neutral-700 hover:text-black cursor-pointer"
              >
                <CloseIcon className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center rounded-2xl border border-neutral-200 px-4 py-5 text-center">
              <img
                src={joinedIcon}
                alt=""
                className="h-14 w-14 object-contain"
              />
              <p className="mt-3 text-sm font-medium text-neutral-900">
                The admin has been notified.
              </p>
              <p className="mt-1 text-[11px] text-neutral-500">
                You&rsquo;ll be notified when the admin approves your request.
              </p>
              <button
                type="button"
                onClick={goExplore}
                className="mt-4 h-11 w-full rounded-full bg-[#91f59a] text-sm font-semibold text-black hover:bg-[#7ce989] active:scale-[0.99] transition cursor-pointer"
              >
                Explore more
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
