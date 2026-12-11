import { useEffect, useState } from "react";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import ReservationCard from "../../components/ReservationCard";
import { MenuIcon, BookmarkIcon } from "../../components/Icons";
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from "../../components/PageStates";

// Sample data shown ONLY when VITE_USE_SAMPLE_DATA=true
const SAMPLE_RESERVATIONS = [
  {
    id: "sample-1",
    equipmentName: "Heavy Duty Tractor",
    reservationDate: "2026-11-22",
    cooperativeName: "Aims Agriculture Cooperative",
    location: "Cararayan, Naga City",
    imageUrl: "",
  },
  {
    id: "sample-2",
    equipmentName: "Rice Transplanter",
    reservationDate: "2026-12-03",
    cooperativeName: "Aims Agriculture Cooperative",
    location: "Cararayan, Naga City",
    imageUrl: "",
  },
];

// Format reservation dates returned by the backend (e.g. "Nov. 22, 2026")
const formatDate = (date) => {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  const formatted = parsedDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  // "Nov 22, 2026" -> "Nov. 22, 2026" ("May" is not abbreviated)
  return formatted.replace(/^(?!May)([A-Za-z]+)/, "$1.");
};

export default function MyReservationsPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getFarmerReservations)
  onLoadReservations,
}) {
  // [BACKEND -> FRONTEND] Stores upcoming reservation records returned by backend
  const [reservations, setReservations] = useState(
    USE_SAMPLE_DATA ? SAMPLE_RESERVATIONS : [],
  );

  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadReservations) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // [FRONTEND <-> BACKEND] Fetch the authenticated farmer's upcoming reservations
  useEffect(() => {
    if (!onLoadReservations || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const loadReservations = async () => {
      try {
        setIsLoading(true);
        setError("");

        const data = await onLoadReservations();

        if (!cancelled) {
          // [BACKEND -> FRONTEND]
          // Expected response: { reservations: [...] }
          // Each record: { id, equipmentName, reservationDate, cooperativeName, location, imageUrl }
          // ASSUMED: confirm field names with backend teammate
          const records = Array.isArray(data) ? data : data?.reservations || [];

          setReservations(records);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "Failed to load reservations.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadReservations();

    return () => {
      cancelled = true;
    };
  }, [onLoadReservations, reloadKey]);

  const hasReservations = reservations.length > 0;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-80px)] w-full max-w-md flex-col bg-white px-5 pt-5 md:max-w-2xl md:bg-transparent md:pt-8">
      {/* Page Header */}
      <div className="mb-5 flex items-center gap-4">
        <button
          type="button"
          aria-label="Open menu"
          className="flex h-8 w-8 shrink-0 items-center justify-center text-neutral-900"
        >
          <MenuIcon />
        </button>

        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#080808]">
          Upcoming reservations
        </h1>
      </div>

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner className="mb-3" />

      {isLoading && <LoadingState message="Loading reservations..." />}

      {!isLoading && error && (
        <ErrorState
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      )}

      {!isLoading && !error && !hasReservations && (
        <EmptyState
          icon={<BookmarkIcon className="hidden" />}
          title="No upcoming reservations"
          text="Equipment you reserve will show up here. Head to Explore to book your first one."
        />
      )}

      {!isLoading && !error && hasReservations && (
        <div className="flex flex-col gap-4 pb-6 md:grid md:grid-cols-2">
          {reservations.map((reservation, index) => (
            <ReservationCard
              key={reservation.id || reservation._id || index}
              reservation={reservation}
              dateLabel={formatDate(reservation.reservationDate)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
