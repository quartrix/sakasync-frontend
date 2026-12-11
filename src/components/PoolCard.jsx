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
      className="w-[122px] shrink-0 cursor-pointer md:w-40"
    >
      <PhotoFrame
        src={pool.imageUrl}
        alt={pool.name}
        className="h-[122px] w-[122px] rounded-2xl md:h-40 md:w-40"
      />

      <p className="mt-2 truncate text-xs font-medium text-neutral-900">
        {pool.name}
        {pool.price != null
          ? ` · ${formatPesoWhole(pool.price)}/${pool.unit || ""}`
          : ""}
      </p>
      <p className="mt-0.5 truncate text-[11px] text-neutral-500">
        {pool.closesAt ? `Closes ${formatShortDate(pool.closesAt)}` : ""}
      </p>
      {pool.currentQuantity != null && pool.targetQuantity != null && (
        <p className="mt-0.5 truncate text-[11px] text-neutral-500 underline underline-offset-2">
          {formatNumber(pool.currentQuantity)} /{" "}
          {formatNumber(pool.targetQuantity)}{" "}
          {pool.unit === "bag" ? "bags" : pool.unit || ""}
        </p>
      )}
    </div>
  );
}
