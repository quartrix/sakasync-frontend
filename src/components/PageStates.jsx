export function LoadingState({ message = "Loading..." }) {
  return (
    <div className="flex flex-1 items-center justify-center py-16">
      <p className="text-sm text-neutral-500">{message}</p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  onBack,
  backLabel = "Go back",
}) {
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center px-5 py-16 text-center"
      role="alert"
    >
      <p className="text-sm text-red-600">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-full bg-[#D9F8D9] px-5 py-2 text-sm font-medium text-neutral-900 cursor-pointer"
        >
          Try again
        </button>
      )}
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="mt-3 text-sm font-medium text-neutral-700 underline underline-offset-2 cursor-pointer"
        >
          {backLabel}
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  text,
  image,
  icon,
  actionLabel,
  onAction,
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-5 pb-16 pt-10 text-center">
      {image && (
        <img src={image} alt="" className="mb-7 h-28 w-40 object-contain" />
      )}
      {icon && (
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#D9F8D9] text-neutral-800">
          {icon}
        </div>
      )}
      <h2 className="text-[14px] font-bold text-neutral-900">{title}</h2>
      {text && (
        <p className="mt-2 max-w-[290px] text-[11px] leading-[1.6] text-neutral-500">
          {text}
        </p>
      )}
      {actionLabel && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 rounded-full bg-[#D9F8D9] px-5 py-2 text-sm font-medium text-neutral-900 cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
