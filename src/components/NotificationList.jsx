import { useLayoutEffect, useRef, useState } from "react";
import {
  Bell,
  CalendarCheck,
  CalendarClock,
  CalendarX,
  Check,
  ChevronDown,
  Megaphone,
  Package,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Tractor,
  UserX,
  Wallet,
  Wrench,
} from "lucide-react";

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

const TONES = {
  good: "bg-[#D9F8D9] text-[#1f5a2a]",
  bad: "bg-red-50 text-red-600",
  warn: "bg-amber-50 text-amber-600",
  neutral: "bg-neutral-100 text-neutral-700",
};

// Notification type (from notification-service) -> icon + colour
function iconFor(type = "") {
  if (type === "verification.verified") return [ShieldCheck, "good"];
  if (type === "verification.rejected") return [ShieldX, "bad"];
  if (type === "verification.needs_review") return [ShieldAlert, "warn"];
  if (type === "membership.rejected") return [UserX, "bad"];
  if (type === "announcement") return [Megaphone, "neutral"];
  if (type.startsWith("reservation.")) {
    if (/approved|completed/.test(type)) return [CalendarCheck, "good"];
    if (/rejected|cancelled/.test(type)) return [CalendarX, "bad"];
    return [CalendarClock, "neutral"];
  }
  if (type === "equipment.available") return [Tractor, "good"];
  if (type.startsWith("maintenance.")) return [Wrench, "warn"];
  if (type.startsWith("payment.")) return [Wallet, "good"];
  if (type.startsWith("pool.")) {
    if (/rejected|failed|cancelled/.test(type)) return [Package, "bad"];
    if (/confirmed|accepted|minimum_reached/.test(type))
      return [Package, "good"];
    return [Package, "neutral"];
  }
  return [Bell, "good"];
}

function NotificationCard({ n, onMarkRead }) {
  const [expanded, setExpanded] = useState(false);
  const [isLong, setIsLong] = useState(false);
  const messageRef = useRef(null);
  const [Icon, tone] = iconFor(n.type);
  const unread = !n.isRead;

  // Only offer "Show more" when the clamped message is actually cut off
  useLayoutEffect(() => {
    const el = messageRef.current;
    if (el && !expanded) setIsLong(el.scrollHeight > el.clientHeight + 1);
  }, [n.message, expanded]);

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    // Opening a notification counts as reading it
    if (next && unread && onMarkRead) onMarkRead(n.id);
  };

  return (
    <article
      className={`rounded-2xl border p-4 shadow-[0_2px_10px_rgba(0,0,0,0.04)] transition-colors ${
        unread
          ? "border-[#cdeccd] bg-[#f6fdf6]"
          : "border-neutral-100 bg-white"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${TONES[tone]}`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3
              className={`text-sm text-neutral-900 ${unread ? "font-bold" : "font-semibold"}`}
            >
              {n.title || "Notification"}
            </h3>
            {unread && (
              <span
                className="mt-1 h-2 w-2 shrink-0 rounded-full bg-green-500"
                aria-label="Unread"
              />
            )}
          </div>

          <p
            ref={messageRef}
            className={`mt-1 whitespace-pre-line break-words text-xs leading-relaxed text-neutral-600 ${
              expanded ? "" : "line-clamp-2"
            }`}
          >
            {n.message || ""}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-xs text-neutral-400">
              {formatDate(n.createdAt)}
            </span>

            {(isLong || expanded) && (
              <button
                type="button"
                onClick={toggle}
                aria-expanded={expanded}
                className="inline-flex items-center gap-1 text-xs font-medium text-neutral-700 hover:text-neutral-950 cursor-pointer"
              >
                {expanded ? "Show less" : "Show more"}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>
            )}

            {unread && onMarkRead && (
              <button
                type="button"
                onClick={() => onMarkRead(n.id)}
                className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-[#2E5A36] hover:text-[#1f3f26] cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Mark as read
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function NotificationList({ notifications = [], onMarkRead }) {
  return (
    <div className="flex flex-col gap-3 pb-6">
      {notifications.map((n, index) => (
        <NotificationCard
          key={n.id || n._id || index}
          n={n}
          onMarkRead={onMarkRead}
        />
      ))}
    </div>
  );
}
