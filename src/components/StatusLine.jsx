// Always rendered, so the layout doesn't jump when a message appears
export default function StatusLine({ error = "", note = "", className = "" }) {
  return (
    <p
      role={error ? "alert" : "status"}
      className={`min-h-4 text-xs ${
        error ? "font-medium text-red-600" : "text-neutral-500"
      } ${className}`}
    >
      {error || note}
    </p>
  );
}
