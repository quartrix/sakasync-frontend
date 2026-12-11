import { BackIcon } from "./Icons";

// variant "overlay" is for buttons that sit on top of a photo
export default function BackButton({
  onClick,
  label = "Go back",
  variant = "default",
  className = "",
}) {
  const look =
    variant === "overlay"
      ? "bg-white/85 hover:bg-white"
      : "bg-[#f4f4f2] hover:bg-[#e8e8e5]";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-neutral-800 active:scale-95 transition cursor-pointer ${look} ${className}`}
    >
      <BackIcon />
    </button>
  );
}
