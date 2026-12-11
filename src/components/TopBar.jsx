// Desktop brand bar. Hidden on mobile unless showOnMobile is set.
export default function TopBar({
  onBrandClick,
  actionLabel,
  onAction,
  tall = false,
  showOnMobile = false,
}) {
  return (
    <header
      className={`${showOnMobile ? "flex" : "hidden md:flex"} mx-auto ${
        tall ? "h-20" : "h-16"
      } w-full max-w-5xl shrink-0 items-center justify-between px-6 sm:px-9`}
    >
      <button
        type="button"
        onClick={onBrandClick}
        className="text-[22px] font-bold tracking-[-0.03em] hover:text-[#39733f] cursor-pointer"
      >
        SakaSync
      </button>
      {actionLabel && (
        <button
          type="button"
          onClick={onAction}
          className="text-sm font-medium text-[#60605d] hover:text-black cursor-pointer"
        >
          &larr; {actionLabel}
        </button>
      )}
    </header>
  );
}
