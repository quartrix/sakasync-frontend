import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import TopBar from "../../components/TopBar";
import BackButton from "../../components/BackButton";
import SampleBanner from "../../components/SampleBanner";
import StatusLine from "../../components/StatusLine";
import CalendarView from "../../components/CalendarView";
import useAccountStatus from "../../hooks/useAccountStatus";
import { VerifiedOnlyNote } from "../../components/VerificationNotice";
import { HeartIcon, ImageIcon } from "../../components/Icons";
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from "../../components/PageStates";
import {
  addDays,
  eachDayKey,
  formatPeso,
  formatRange,
  todayKey,
} from "../../utils/format";

// Sample equipment shown ONLY when VITE_USE_SAMPLE_DATA=true.
// Unavailable dates are relative to today so the calendar always has some to show.
const makeSampleEquipment = () => {
  const today = todayKey();
  return {
    id: "sample-1",
    name: "Landini 5000 tractor",
    subtitle: "For land preparation and general fieldwork.",
    location: "Cararayan, Naga City",
    availableQuantity: 5,
    pricePerDay: 423,
    organizerName: "Aims Agriculture Cooperative",
    organizerLocation: "Cararayan, Naga City",
    about:
      "A Landini 5000 tractor for land preparation and general fieldwork in Cararayan, Naga City.\n\nConfirm available units, attachments, and rental arrangements with Aims Agriculture Cooperative before reserving.",
    imageUrls: [],
    isFavorite: false,
    unavailableDates: [2, 3, 8, 9, 10].map((n) => addDays(today, n)),
  };
};

// Preview-only quote. In real mode the quote ALWAYS comes from the backend.
const makeSampleQuote = (startDate, endDate, quantity = 1) => {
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

const STEPS = [
  {
    title: "Confirm availability",
    text: "Check units and your preferred dates.",
  },
  {
    title: "Arrange pickup and return",
    text: "Agree on times with the organizer.",
  },
  { title: "Inspect before use", text: "Check condition and safe operation." },
];

export default function EquipmentCalendarPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getEquipmentDetail)
  onLoadEquipmentDetail,
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getReservationQuote)
  onGetQuote,
  // [FRONTEND -> BACKEND] Optional callback to save a favorite (not in apiClient.js yet)
  onToggleFavorite,
}) {
  const navigate = useNavigate();
  const { equipmentId } = useParams();

  // [BACKEND -> FRONTEND] Equipment details returned by the backend
  const [equipment, setEquipment] = useState(() =>
    USE_SAMPLE_DATA ? makeSampleEquipment() : null,
  );
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadEquipmentDetail) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [activeImage, setActiveImage] = useState(0);
  const [isFavorite, setIsFavorite] = useState(false);
  const [showFullAbout, setShowFullAbout] = useState(false);

  // Draft selection (start, optional end). The month view lives in CalendarView.
  const today = todayKey();
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [calendarError, setCalendarError] = useState("");

  // Dates the person pressed "Add" on, and the backend's price for them
  const [confirmed, setConfirmed] = useState(null);
  // [BACKEND -> FRONTEND] Quote: { days, totalPrice, breakdown: [{ label, amount }] }
  const [quote, setQuote] = useState(null);
  const [isQuoting, setIsQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const quoteRequestId = useRef(0);

  // [FRONTEND <-> BACKEND] Fetch one piece of equipment by id
  useEffect(() => {
    if (!onLoadEquipmentDetail || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const loadEquipment = async () => {
      try {
        setIsLoading(true);
        setError("");

        const data = await onLoadEquipmentDetail(equipmentId);

        if (!cancelled) {
          // [BACKEND -> FRONTEND]
          // Expected: { id, name, subtitle, location, availableQuantity, pricePerDay,
          //   organizerName, organizerLocation, about, imageUrls: [], isFavorite,
          //   unavailableDates: ["YYYY-MM-DD", ...] }
          // PROVISIONAL: confirm field names with backend teammate.
          // Availability is decided by the backend; the page only displays it.
          const record = data?.equipment || data;
          setEquipment(record && record.id ? record : null);
          setIsFavorite(Boolean(record?.isFavorite));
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
  }, [onLoadEquipmentDetail, equipmentId, reloadKey]);

  const handleBack = () => navigate("/farmer/equipment");

  const handleToggleFavorite = async () => {
    const next = !isFavorite;
    setIsFavorite(next);

    if (USE_SAMPLE_DATA || !onToggleFavorite || !equipment) return;

    try {
      // [FRONTEND -> BACKEND] Save the favorite choice (endpoint not defined yet)
      // ASSUMED: confirm with backend teammate
      await onToggleFavorite(equipment.id, next);
    } catch {
      setIsFavorite(!next);
    }
  };

  const handleHeroScroll = (e) => {
    const el = e.currentTarget;
    if (el.clientWidth)
      setActiveImage(Math.round(el.scrollLeft / el.clientWidth));
  };

  const unavailable = new Set(equipment?.unavailableDates || []);
  const isDisabledDay = (key) => key < today || unavailable.has(key);

  // Any change to the draft dates invalidates the old quote
  const resetQuote = () => {
    quoteRequestId.current += 1;
    setConfirmed(null);
    setQuote(null);
    setQuoteError("");
    setIsQuoting(false);
  };

  const handleDayClick = (key) => {
    if (isDisabledDay(key)) return;
    setCalendarError("");
    resetQuote();

    // Start a new selection
    if (!startDate || endDate || key < startDate) {
      setStartDate(key);
      setEndDate("");
      return;
    }

    // Same day again keeps a one-day selection
    if (key === startDate) return;

    // Display check only; the backend validates the range for real
    const blocked = eachDayKey(startDate, key).some(isDisabledDay);
    if (blocked) {
      setCalendarError("Some dates in that range are not available.");
      return;
    }
    setEndDate(key);
  };

  const handleClearDates = () => {
    setStartDate("");
    setEndDate("");
    setCalendarError("");
    resetQuote();
  };

  const handleAddDates = async () => {
    if (!startDate || !equipment) return;

    const range = { startDate, endDate: endDate || startDate };
    const requestId = ++quoteRequestId.current;

    setConfirmed(range);
    setQuote(null);
    setQuoteError("");

    if (USE_SAMPLE_DATA) {
      setQuote(makeSampleQuote(range.startDate, range.endDate));
      return;
    }

    if (!onGetQuote) {
      setQuoteError("Pricing is not connected to the server yet.");
      return;
    }

    setIsQuoting(true);
    try {
      // [FRONTEND <-> BACKEND] POST /api/reservations/quote  { equipmentId, startDate, endDate, quantity }
      // [BACKEND -> FRONTEND] { days, totalPrice, breakdown: [{ label, amount }] }
      // PROVISIONAL: confirm with backend teammate. Price and day count are backend-owned.
      const result = await onGetQuote({
        equipmentId: equipment.id,
        startDate: range.startDate,
        endDate: range.endDate,
        quantity: 1,
      });
      if (requestId === quoteRequestId.current) setQuote(result);
    } catch (err) {
      if (requestId === quoteRequestId.current) {
        setQuoteError(
          err instanceof TypeError
            ? "Cannot reach the server. Please check your connection and try again."
            : err?.message || "Could not get the price. Please try again.",
        );
      }
    } finally {
      if (requestId === quoteRequestId.current) setIsQuoting(false);
    }
  };

  const handleReserve = () => {
    if (!equipment || !confirmed || !quote) return;

    // Hand the choice to the review page (nothing is saved until the review page submits)
    navigate("/farmer/reservations/review", {
      state: {
        equipment: {
          id: equipment.id,
          name: equipment.name,
          subtitle: equipment.subtitle,
          organizerName: equipment.organizerName,
          location: equipment.organizerLocation || equipment.location,
          imageUrl: equipment.imageUrls?.[0] || "",
          maxQuantity: equipment.availableQuantity,
        },
        startDate: confirmed.startDate,
        endDate: confirmed.endDate,
        quantity: 1,
        quote,
      },
    });
  };

  const images = equipment?.imageUrls || [];
  const aboutText = equipment?.about || "";
  const { isVerified } = useAccountStatus();
  const canReserve = Boolean(confirmed && quote) && !isQuoting && isVerified;

  const summaryNote =
    quote && confirmed
      ? `For ${quote.days} ${quote.days === 1 ? "day" : "days"}  ${formatRange(confirmed.startDate, confirmed.endDate)}`
      : "Select your dates, then press Add to see the total.";

  // Price + Reserve, shown in the sticky bottom bar (phone/tablet) or the side panel (desktop)
  const bookingBar = equipment && (
    <>
      <p className="text-base font-bold text-neutral-900">
        {quote
          ? formatPeso(quote.totalPrice)
          : equipment.pricePerDay != null
            ? `${formatPeso(equipment.pricePerDay)} / day`
            : ""}
      </p>
      <StatusLine error={quoteError} note={summaryNote} />
      <button
        type="button"
        onClick={handleReserve}
        disabled={!canReserve}
        className="mt-2 h-12 w-full rounded-full bg-[#91f59a] text-[15px] font-semibold text-black hover:bg-[#7ce989] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
      >
        Reserve
      </button>
      {!isVerified && <VerifiedOnlyNote className="mt-2" />}
    </>
  );

  return (
    <div className="min-h-dvh bg-white md:bg-[#f7f8f6] text-[#080808] flex flex-col">
      <TopBar
        onBrandClick={handleBack}
        actionLabel="Back to equipment"
        onAction={handleBack}
      />

      <main className="flex-1 flex justify-center md:items-start md:py-6">
        <div className="relative flex w-full max-w-md flex-col bg-white md:max-w-2xl md:rounded-[28px] md:border md:border-neutral-200 md:shadow-sm lg:max-w-5xl lg:border-0 lg:bg-transparent lg:px-8 lg:shadow-none">
          {isLoading && <LoadingState message="Loading equipment..." />}

          {!isLoading && error && (
            <ErrorState
              message={error}
              onRetry={() => setReloadKey((key) => key + 1)}
              onBack={handleBack}
              backLabel="Back to equipment"
            />
          )}

          {!isLoading && !error && !equipment && (
            <EmptyState
              title="Equipment not found"
              text="This equipment may have been removed or is no longer available."
              actionLabel="Back to equipment"
              onAction={handleBack}
            />
          )}

          {!isLoading && !error && equipment && (
            <>
              <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
              <div className="lg:overflow-hidden lg:rounded-[28px] lg:border lg:border-neutral-200 lg:bg-white">
              {/* Photo Hero (scrolls sideways when there are several photos) */}
              <div className="relative">
                <div
                  onScroll={handleHeroScroll}
                  className="flex h-72 snap-x snap-mandatory overflow-x-auto bg-[#f4f4f2] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:h-96 md:rounded-t-[28px] lg:h-[420px] lg:rounded-none"
                >
                  {images.length > 0 ? (
                    images.map((src, index) => (
                      <img
                        key={src + index}
                        src={src}
                        alt={`${equipment.name} photo ${index + 1}`}
                        className="h-full w-full shrink-0 snap-center object-cover"
                      />
                    ))
                  ) : (
                    <div className="flex h-full w-full shrink-0 items-center justify-center text-neutral-400">
                      <ImageIcon className="h-12 w-12" />
                    </div>
                  )}
                </div>

                <BackButton
                  variant="overlay"
                  onClick={handleBack}
                  label="Back to equipment"
                  className="absolute left-4 top-4 md:hidden"
                />

                <button
                  type="button"
                  onClick={handleToggleFavorite}
                  aria-label={
                    isFavorite ? "Remove from favorites" : "Add to favorites"
                  }
                  aria-pressed={isFavorite}
                  className={`absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/85 hover:bg-white active:scale-95 transition cursor-pointer ${
                    isFavorite ? "text-red-500" : "text-neutral-800"
                  }`}
                >
                  <HeartIcon filled={isFavorite} className="h-4.5 w-4.5" />
                </button>

                {images.length > 1 && (
                  <div
                    className="absolute bottom-9 left-1/2 flex -translate-x-1/2 gap-2"
                    aria-hidden="true"
                  >
                    {images.map((src, index) => (
                      <span
                        key={src + index}
                        className={`h-2 w-2 rounded-full ${
                          index === activeImage ? "bg-white" : "bg-white/50"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Content Card */}
              <div className="relative -mt-6 rounded-t-3xl bg-white px-5 pt-6 lg:mt-0 lg:rounded-none lg:px-8 lg:pb-8">
                <SampleBanner />

                {/* Title */}
                <div className="text-center">
                  <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#080808] lg:text-[28px]">
                    {equipment.name}
                  </h1>
                  {equipment.subtitle && (
                    <p className="mt-2 text-xs text-neutral-600 lg:text-sm">
                      {equipment.subtitle}
                    </p>
                  )}
                  <p className="mt-0.5 text-xs text-neutral-600 lg:text-sm">
                    {[
                      equipment.location,
                      equipment.availableQuantity != null
                        ? `Quantity available: ${equipment.availableQuantity}`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  </p>
                </div>

                {/* Organizer */}
                {equipment.organizerName && (
                  <div className="mt-5 border-t border-neutral-200 pt-4">
                    <p className="text-xs text-neutral-500">Organized by</p>
                    <p className="mt-1 text-xs font-semibold text-neutral-900 lg:text-sm">
                      {equipment.organizerName}
                    </p>
                    {equipment.organizerLocation && (
                      <p className="mt-0.5 text-xs text-neutral-600">
                        {equipment.organizerLocation}
                      </p>
                    )}
                  </div>
                )}

                {/* How it works */}
                <ol className="mt-4 space-y-4 border-t border-neutral-200 pt-4">
                  {STEPS.map((step, index) => (
                    <li key={step.title} className="flex gap-4">
                      <span className="w-5 shrink-0 text-xs text-neutral-500">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-neutral-900 lg:text-sm">
                          {step.title}
                        </p>
                        <p className="mt-0.5 text-xs text-neutral-600 lg:text-sm">
                          {step.text}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>

                {/* About */}
                {aboutText && (
                  <div className="mt-4 border-t border-neutral-200 pt-4">
                    <h2 className="text-sm font-semibold text-neutral-900">
                      About this equipment
                    </h2>
                    <p
                      className={`mt-3 whitespace-pre-line text-xs leading-relaxed text-neutral-700 lg:text-sm ${
                        showFullAbout ? "" : "line-clamp-4"
                      }`}
                    >
                      {aboutText}
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowFullAbout((prev) => !prev)}
                      className="mt-4 h-11 w-full rounded-full bg-[#f4f4f2] text-sm font-medium text-neutral-900 hover:bg-[#e8e8e5] transition cursor-pointer"
                    >
                      {showFullAbout ? "Show less" : "Show more"}
                    </button>
                  </div>
                )}

              </div>
              </div>

              {/* Booking panel: calendar (+ price and Reserve on desktop) */}
              <aside className="px-5 lg:sticky lg:top-6 lg:rounded-[28px] lg:border lg:border-neutral-200 lg:bg-white lg:p-6">
                <div className="mt-6 pb-6 lg:mt-0 lg:pb-0">
                  <h2 className="mb-4 text-lg font-semibold text-neutral-900">
                    Select reservation date
                  </h2>

                  <CalendarView
                    startDate={startDate}
                    endDate={endDate}
                    isDisabledDay={isDisabledDay}
                    onDayClick={handleDayClick}
                  />

                  {/* Always rendered so the card doesn't jump when a message appears */}
                  <StatusLine
                    error={calendarError}
                    className="mt-2 text-center"
                  />

                  <div className="mt-2 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={handleClearDates}
                      disabled={!startDate}
                      className="text-xs font-medium text-neutral-500 disabled:text-neutral-300 disabled:cursor-not-allowed hover:text-neutral-800 cursor-pointer"
                    >
                      Clear dates
                    </button>
                    <button
                      type="button"
                      onClick={handleAddDates}
                      disabled={!startDate || isQuoting}
                      className="rounded-full bg-[#D9F8D9] px-6 py-2 text-xs font-semibold text-neutral-900 hover:bg-[#c5f2c5] disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
                    >
                      {isQuoting ? "Checking..." : "Add"}
                    </button>
                  </div>
                </div>
                <div className="mt-5 hidden border-t border-neutral-200 pt-4 lg:block">
                  {bookingBar}
                </div>
              </aside>
              </div>

              {/* Price + Reserve: sticks to the bottom of the screen on phones/tablets (desktop shows it in the side panel) */}
              <div className="sticky bottom-0 z-10 border-t border-neutral-200 bg-white px-5 pb-4 pt-3 md:rounded-b-[28px] lg:hidden">
                {bookingBar}
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
