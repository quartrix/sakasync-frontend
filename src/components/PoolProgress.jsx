const formatNumber = (value) => Number(value).toLocaleString("en-PH");

// Display only: every number comes from the backend
export default function PoolProgress({
  currentQuantity,
  targetQuantity,
  percent,
  unit = "",
  className = "",
  children,
}) {
  // Clamped only so the bar never draws outside its track
  const width = Math.min(100, Math.max(0, Number(percent) || 0));

  return (
    <div
      className={`rounded-2xl border border-neutral-100 bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.08)] ${className}`}
    >
      <div className="flex items-center justify-between text-[11px] text-neutral-900">
        <span>
          {formatNumber(currentQuantity)}
          {unit} of {formatNumber(targetQuantity)}
          {unit}
        </span>
        <span>{percent}%</span>
      </div>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={width}
        className="mt-2 h-2 w-full rounded-full bg-[#d9e0d6]"
      >
        <div
          className="h-full rounded-full bg-[#91f59a]"
          style={{ width: `${width}%` }}
        />
      </div>

      {children}
    </div>
  );
}
