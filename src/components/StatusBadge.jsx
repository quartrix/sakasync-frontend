const TONES = {
  pending: "bg-amber-50 text-amber-700",
  approved: "bg-[#eef7ee] text-[#2E5A36]",
  rejected: "bg-red-50 text-red-600",
  neutral: "bg-[#f4f4f2] text-neutral-600",
};

// The status text and meaning come from the backend; this only picks the color.
export default function StatusBadge({ status = "", label }) {
  const key = String(status).toLowerCase();
  const tone = TONES[key] || TONES.neutral;

  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${tone}`}
    >
      {label || status}
    </span>
  );
}
