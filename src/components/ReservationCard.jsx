import PhotoFrame from "./PhotoFrame";
import StatusBadge from "./StatusBadge";

// dateLabel is formatted by the page, so this card only displays
export default function ReservationCard({ reservation, dateLabel }) {
  return (
    <div className="overflow-hidden rounded-3xl border border-neutral-100 bg-white shadow-[0_2px_12px_rgba(0,0,0,0.08)] md:rounded-[28px] md:border-neutral-200">
      <PhotoFrame
        src={reservation.imageUrl}
        alt={reservation.equipmentName || "Reserved equipment"}
        className="h-44 w-full"
      />
      <div className="px-5 pb-5 pt-4">
        <h2 className="text-lg font-medium text-neutral-900">
          {reservation.equipmentName || "Equipment"}
        </h2>
        <p className="mt-1 text-sm text-neutral-700">{dateLabel}</p>

        {reservation.statusLabel && (
          <div className="mt-3">
            <StatusBadge
              status={reservation.status}
              label={reservation.statusLabel}
            />
          </div>
        )}

        <div className="mt-4">
          <p className="text-xs font-medium text-neutral-900">
            {reservation.cooperativeName || ""}
          </p>
          <p className="mt-0.5 text-xs text-neutral-600">
            {reservation.location || ""}
          </p>
        </div>
      </div>
    </div>
  );
}
