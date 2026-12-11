// Display only: the percent always comes from the backend.
// Clamped only so the bar never draws outside its track.
export default function ProgressBar({
  percent,
  color = "bg-[#91f59a]",
  className = "",
}) {
  const width = Math.min(100, Math.max(0, Number(percent) || 0));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={width}
      className={`h-1.5 w-full rounded-full bg-[#e8e8e5] ${className}`}
    >
      <div
        className={`h-full rounded-full ${color}`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}
