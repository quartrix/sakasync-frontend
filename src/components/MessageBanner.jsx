const STYLES = {
  error: "bg-red-50 text-red-600",
  success: "bg-[#eef7ee] font-medium text-[#2E5A36]",
  info: "bg-[#f4f4f2] text-neutral-600",
};

export default function MessageBanner({
  type = "info",
  children,
  className = "mb-4",
}) {
  if (!children) return null;

  return (
    <p
      role={type === "error" ? "alert" : "status"}
      className={`rounded-xl px-4 py-2.5 text-xs ${STYLES[type]} ${className}`}
    >
      {children}
    </p>
  );
}
