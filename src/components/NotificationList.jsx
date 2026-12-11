import { BellIcon } from "./Icons";

// Timestamps are formatted for display only
const formatDate = (date) => {
  if (!date) return "";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

export default function NotificationList({ notifications = [] }) {
  return (
    <div className="flex flex-col gap-3 pb-6">
      {notifications.map((n, index) => (
        <div
          key={n.id || n._id || index}
          className="rounded-2xl border border-neutral-100 bg-white p-4 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D9F8D9] text-neutral-800">
              <BellIcon />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-neutral-900">
                  {n.title || "Notification"}
                </h3>
                {!n.isRead && (
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-green-500" />
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600">
                {n.message || ""}
              </p>
              <p className="mt-2 text-[10px] text-neutral-400">
                {formatDate(n.createdAt)}
              </p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
