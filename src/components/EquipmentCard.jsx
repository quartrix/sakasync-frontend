import PhotoFrame from "./PhotoFrame";
import { HeartIcon } from "./Icons";
import { formatPesoWhole } from "../utils/format";

export default function EquipmentCard({
  item,
  isFavorite = false,
  onOpen,
  onToggleFavorite,
}) {
  return (
    <div
      role="link"
      tabIndex={0}
      onClick={() => onOpen?.(item)}
      onKeyDown={(e) => e.key === "Enter" && onOpen?.(item)}
      className="w-[122px] shrink-0 cursor-pointer md:w-40"
    >
      <PhotoFrame
        src={item.imageUrl}
        alt={item.name}
        className="h-[122px] w-[122px] rounded-2xl md:h-40 md:w-40"
      >
        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(item.id);
            }}
            aria-label={
              isFavorite ? "Remove from favorites" : "Add to favorites"
            }
            aria-pressed={isFavorite}
            className={`absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/70 cursor-pointer ${
              isFavorite ? "text-red-500" : "text-neutral-700"
            }`}
          >
            <HeartIcon filled={isFavorite} />
          </button>
        )}
      </PhotoFrame>

      <p className="mt-2 truncate text-xs font-medium text-neutral-900">
        {item.name}
      </p>
      <p className="mt-0.5 truncate text-[11px] text-neutral-500">
        {item.pricePerDay != null
          ? `${formatPesoWhole(item.pricePerDay)} / day`
          : ""}
        {item.rating != null ? ` ${item.rating}` : ""}
      </p>
    </div>
  );
}
