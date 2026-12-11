import { USE_SAMPLE_DATA } from "../config";

// Shows only when VITE_USE_SAMPLE_DATA=true, so pages just drop it in
export default function SampleBanner({
  message = "Sample data (backend not connected)",
  className = "mb-4",
}) {
  if (!USE_SAMPLE_DATA) return null;

  return (
    <p
      className={`rounded-full bg-[#f4f4f2] px-3 py-1 text-center text-[11px] text-neutral-500 ${className}`}
    >
      {message}
    </p>
  );
}
