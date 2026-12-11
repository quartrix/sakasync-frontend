// Label sits on the border of the box. `bg` must match the card behind it.
export default function FloatingField({
  label,
  htmlFor,
  children,
  bg = "bg-white",
  className = "",
}) {
  return (
    <div className={`relative ${className}`}>
      <label
        htmlFor={htmlFor}
        className={`absolute -top-2 left-3 z-10 px-1 text-[10px] text-neutral-600 ${bg}`}
      >
        {label}
      </label>
      {children}
    </div>
  );
}
