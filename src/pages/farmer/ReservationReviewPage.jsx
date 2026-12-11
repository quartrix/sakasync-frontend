import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import TopBar from "../../components/TopBar";
import PhotoFrame from "../../components/PhotoFrame";
import SampleBanner from "../../components/SampleBanner";
import StatusLine from "../../components/StatusLine";
import useAccountStatus from "../../hooks/useAccountStatus";
import { VerifiedOnlyNote } from "../../components/VerificationNotice";
import { EmptyState } from "../../components/PageStates";
import { CloseIcon } from "../../components/Icons";
import { eachDayKey, formatPeso, formatRange } from "../../utils/format";

// Preview-only quote. In real mode the quote ALWAYS comes from the backend.
const makeSampleQuote = (startDate, endDate, quantity) => {
  const days = eachDayKey(startDate, endDate).length;
  return {
    days,
    totalPrice: 423 * days * quantity,
    breakdown: [
      {
        label: `Rental fee (${days} day × ${quantity})`,
        amount: 423 * days * quantity,
      },
    ],
  };
};

const PAYMENT_OPTIONS = [
  { key: "cash", label: "Cash upon receiving" },
  { key: "ewallet", label: "E-wallet" },
];

const EDIT_BUTTON_CLASS =
  "shrink-0 rounded-lg bg-[#f4f4f2] px-5 py-1.5 text-xs font-semibold text-neutral-900 hover:bg-[#e8e8e5] disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer";

// A TypeError from fetch means the server could not be reached at all
const friendlyError = (err, fallback) =>
  err instanceof TypeError
    ? "Cannot reach the server. Please check your connection and try again."
    : err?.message || fallback;

export default function ReservationReviewPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getReservationQuote)
  onGetQuote,
  // [FRONTEND -> BACKEND] Callback from apiClient.js (createReservation)
  onCreateReservation,
}) {
  const navigate = useNavigate();
  const location = useLocation();

  // Set by EquipmentCalendarPage when "Reserve" is pressed
  const booking = location.state;
  const equipment = booking?.equipment;

  // [BACKEND -> FRONTEND] Quote: { days, totalPrice, breakdown: [{ label, amount }] }
  const [quote, setQuote] = useState(booking?.quote || null);
  const [quantity, setQuantity] = useState(booking?.quantity || 1);
  const [isEditingQuantity, setIsEditingQuantity] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cash");

  const [isQuoting, setIsQuoting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [error, setError] = useState("");

  const handleClose = () => navigate(-1);

  const handleEditDates = () => {
    if (equipment) navigate(`/farmer/equipment/${equipment.id}`);
  };

  const maxQuantity = Number(equipment?.maxQuantity) || 99;

  const handleChangeQuantity = async (nextQuantity) => {
    if (nextQuantity < 1 || nextQuantity > maxQuantity || isQuoting) return;

    const previous = quantity;
    setQuantity(nextQuantity);
    setError("");

    if (USE_SAMPLE_DATA) {
      setQuote(
        makeSampleQuote(booking.startDate, booking.endDate, nextQuantity),
      );
      return;
    }

    if (!onGetQuote) {
      setQuantity(previous);
      setError("Pricing is not connected to the server yet.");
      return;
    }

    setIsQuoting(true);
    try {
      // [FRONTEND <-> BACKEND] POST /api/reservations/quote  { equipmentId, startDate, endDate, quantity }
      // [BACKEND -> FRONTEND] { days, totalPrice, breakdown: [{ label, amount }] }
      // The new total is always the backend's number.
      const result = await onGetQuote({
        equipmentId: equipment.id,
        startDate: booking.startDate,
        endDate: booking.endDate,
        quantity: nextQuantity,
      });
      setQuote(result);
    } catch (err) {
      setQuantity(previous);
      setError(
        friendlyError(err, "Could not update the price. Please try again."),
      );
    } finally {
      setIsQuoting(false);
    }
  };

  const { isVerified } = useAccountStatus();

  const handleReserve = async () => {
    if (!isVerified) return;
    if (isSubmitting || isQuoting || !booking) return;
    setError("");

    // Design preview (VITE_USE_SAMPLE_DATA=true in .env): nothing is saved
    if (USE_SAMPLE_DATA) {
      navigate("/farmer/reservations", { replace: true });
      return;
    }

    if (!onCreateReservation) {
      setError("Reservations are not connected to the server yet.");
      return;
    }

    setIsSubmitting(true);
    setIsSlow(false);

    // Free-tier backends can take 30-60s to wake up, so tell the user it's not frozen
    const slowTimer = setTimeout(() => setIsSlow(true), 4000);

    try {
      // [FRONTEND <-> BACKEND] POST /api/reservations
      // { equipmentId, startDate, endDate, quantity, paymentMethod: "cash" | "ewallet" }
      // [BACKEND -> FRONTEND] { id, status }
      // PROVISIONAL: confirm with backend teammate. The backend re-checks availability
      // and recomputes the price; the total shown here is never trusted.
      await onCreateReservation({
        equipmentId: equipment.id,
        startDate: booking.startDate,
        endDate: booking.endDate,
        quantity,
        paymentMethod,
      });

      navigate("/farmer/reservations", { replace: true });
    } catch (err) {
      // [BACKEND -> FRONTEND] e.g. "Those dates were just taken."
      setError(
        friendlyError(
          err,
          "Could not complete the reservation. Please try again.",
        ),
      );
    } finally {
      clearTimeout(slowTimer);
      setIsSlow(false);
      setIsSubmitting(false);
    }
  };

  const dateLabel = booking
    ? formatRange(booking.startDate, booking.endDate)
    : "";
  const dayLabel = quote
    ? `For ${quote.days} ${quote.days === 1 ? "day" : "days"}`
    : "";

  return (
    <div className="min-h-dvh bg-white md:bg-[#f7f8f6] text-[#080808] flex flex-col">
      <TopBar
        onBrandClick={() => navigate("/farmer/equipment")}
        actionLabel="Back"
        onAction={handleClose}
      />

      <main className="flex-1 flex justify-center md:items-start md:py-6">
        <div className="flex w-full max-w-md flex-col bg-white md:max-w-xl md:rounded-[28px] md:border md:border-neutral-200 md:shadow-sm">
          {/* Nothing to review (opened directly or after a lost session) */}
          {!booking && (
            <EmptyState
              title="Nothing to review"
              text="Pick a piece of equipment and your dates first."
              actionLabel="Browse equipment"
              onAction={() => navigate("/farmer/equipment")}
            />
          )}

          {booking && (
            <>
              {/* Header */}
              <div className="relative flex h-14 shrink-0 items-center justify-center border-b border-neutral-200 px-5">
                <h1 className="text-base font-semibold text-neutral-900">
                  Request to book
                </h1>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close"
                  className="absolute right-4 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-neutral-700 hover:text-black cursor-pointer"
                >
                  <CloseIcon />
                </button>
              </div>

              <div className="flex-1 px-5 pb-6 pt-5">
                <SampleBanner message="Sample data (nothing will be saved)" />

                {/* Equipment summary */}
                <div className="flex items-center gap-4">
                  <PhotoFrame
                    src={equipment?.imageUrl}
                    alt={equipment?.name}
                    className="h-16 w-24 shrink-0 rounded-lg"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs text-neutral-500">
                      {equipment?.organizerName}
                    </p>
                    <p className="text-sm font-semibold text-neutral-900">
                      {equipment?.name}
                    </p>
                    {equipment?.location && (
                      <p className="truncate text-xs text-neutral-500">
                        {equipment.location}
                      </p>
                    )}
                  </div>
                </div>

                {/* Requested details */}
                <h2 className="mt-5 border-t border-neutral-200 pt-4 text-sm font-semibold text-neutral-900">
                  Your requested dates
                </h2>

                <div className="mt-4 space-y-4">
                  {/* Dates */}
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-neutral-900">
                        Dates
                      </p>
                      <p className="mt-0.5 text-xs text-neutral-600">
                        {dateLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleEditDates}
                      className={EDIT_BUTTON_CLASS}
                    >
                      Edit
                    </button>
                  </div>

                  {/* Quantity */}
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-neutral-900">
                        Quantity
                      </p>
                      {isEditingQuantity ? (
                        <div className="mt-1 flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleChangeQuantity(quantity - 1)}
                            disabled={quantity <= 1 || isQuoting}
                            aria-label="Decrease quantity"
                            className="flex h-7 w-7 items-center justify-center rounded-full border border-neutral-300 text-sm disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            &minus;
                          </button>
                          <span className="min-w-4 text-center text-sm font-semibold tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleChangeQuantity(quantity + 1)}
                            disabled={quantity >= maxQuantity || isQuoting}
                            aria-label="Increase quantity"
                            className="flex h-7 w-7 items-center justify-center rounded-full border border-neutral-300 text-sm disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <p className="mt-0.5 text-xs text-neutral-600">
                          {quantity}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsEditingQuantity((prev) => !prev)}
                      className={EDIT_BUTTON_CLASS}
                    >
                      {isEditingQuantity ? "Done" : "Edit"}
                    </button>
                  </div>

                  {/* Total price (backend-owned) */}
                  <div>
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-neutral-900">
                          Total Price
                        </p>
                        <p className="mt-0.5 text-xs text-neutral-600">
                          {isQuoting
                            ? "Updating..."
                            : quote
                              ? formatPeso(quote.totalPrice)
                              : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowDetails((prev) => !prev)}
                        disabled={!quote?.breakdown?.length}
                        aria-expanded={showDetails}
                        className={EDIT_BUTTON_CLASS}
                      >
                        {showDetails ? "Hide" : "Details"}
                      </button>
                    </div>

                    {showDetails && quote?.breakdown?.length > 0 && (
                      <ul className="mt-3 space-y-1.5 rounded-xl bg-neutral-50 px-4 py-3 text-xs text-neutral-700">
                        {quote.breakdown.map((line, index) => (
                          <li
                            key={line.label + index}
                            className="flex justify-between gap-3"
                          >
                            <span>{line.label}</span>
                            <span className="font-medium tabular-nums">
                              {formatPeso(line.amount)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Payment */}
                <h2 className="mt-6 border-t border-neutral-200 pt-4 text-sm font-semibold text-neutral-900">
                  Choose how to pay
                </h2>

                <div
                  className="mt-3 divide-y divide-neutral-100"
                  role="radiogroup"
                  aria-label="Payment method"
                >
                  {PAYMENT_OPTIONS.map((option) => {
                    const isSelected = paymentMethod === option.key;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setPaymentMethod(option.key)}
                        className="flex w-full items-center justify-between gap-4 py-4 text-left cursor-pointer"
                      >
                        <div>
                          <p className="text-sm font-medium text-neutral-900">
                            {option.label}
                          </p>
                          {option.key === "cash" && quote && (
                            <p className="mt-0.5 text-xs text-neutral-600">
                              {formatPeso(quote.totalPrice)}
                            </p>
                          )}
                        </div>
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                            isSelected ? "border-black" : "border-neutral-300"
                          }`}
                        >
                          {isSelected && (
                            <span className="h-3 w-3 rounded-full bg-black" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Price + Reserve (sticks to the bottom of the screen) */}
              <div className="sticky bottom-0 z-10 border-t border-neutral-200 bg-white px-5 pb-4 pt-3 md:rounded-b-[28px]">
                <p className="text-base font-bold text-neutral-900">
                  {quote ? formatPeso(quote.totalPrice) : ""}
                </p>
                <p className="text-xs text-neutral-500">
                  {dayLabel} {dateLabel}
                </p>

                {/* Always rendered so the bar doesn't jump when a message appears */}
                <StatusLine
                  className="mt-1"
                  error={error}
                  note={
                    isSlow
                      ? "Waking up the server, this can take up to a minute..."
                      : ""
                  }
                />

                <button
                  type="button"
                  onClick={handleReserve}
                  disabled={isSubmitting || isQuoting || !quote || !isVerified}
                  className="mt-1 h-12 w-full rounded-full bg-[#91f59a] text-[15px] font-semibold text-black hover:bg-[#7ce989] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  {isSubmitting ? "Reserving..." : "Reserve"}
                </button>
                {!isVerified && <VerifiedOnlyNote className="mt-2" />}
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
