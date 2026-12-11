import PhotoFrame from "./PhotoFrame";
import { formatPesoWhole, formatShortDate } from "../utils/format";

const formatNumber = (value) => Number(value).toLocaleString("en-PH");

export default function PoolCard({ pool, onOpen }) {
  return (
    <div
      role="link"
      tabIndex={0}
      onClick={() => onOpen?.(pool)}
      onKeyDown={(e) => e.key === "Enter" && onOpen?.(pool)}
      className="w-[136px] shrink-0 cursor-pointer md:w-auto"
    >
      <PhotoFrame
        src={pool.imageUrl}
        alt={pool.name}
        className="h-[136px] w-[136px] rounded-2xl md:aspect-square md:h-auto md:w-full"
      />

      <p className="mt-2 truncate text-sm font-medium text-neutral-900">
        {pool.name}
        {pool.price != null
          ? ` · ${formatPesoWhole(pool.price)}/${pool.unit || ""}`
          : ""}
      </p>
      <p className="mt-0.5 truncate text-xs text-neutral-500">
        {pool.closesAt ? `Closes ${formatShortDate(pool.closesAt)}` : ""}
      </p>
      {pool.currentQuantity != null && pool.targetQuantity != null && (
        <p className="mt-0.5 truncate text-xs text-neutral-500 underline underline-offset-2">
          {formatNumber(pool.currentQuantity)} /{" "}
          {formatNumber(pool.targetQuantity)}{" "}
          {pool.unit === "bag" ? "bags" : pool.unit || ""}
        </p>
      )}
    </div>
  );
}
