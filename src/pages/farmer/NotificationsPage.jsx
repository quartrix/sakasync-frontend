import { useEffect, useState } from "react";
import { CheckCheck } from "lucide-react";
import notificationImage from "../../assets/waiting-icon.png";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import NotificationList from "../../components/NotificationList";
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from "../../components/PageStates";

// Sample notifications shown ONLY when VITE_USE_SAMPLE_DATA=true
const SAMPLE_NOTIFICATIONS = [
  {
    id: "sample-1",
    title: "Reservation approved",
    message:
      "Your Heavy Duty Tractor reservation for Nov. 22, 2026 is confirmed.",
    createdAt: "2026-11-20T09:30:00",
    isRead: false,
  },
  {
    id: "sample-2",
    title: "Bulk pool update",
    message: "The fertilizer pool you joined has reached its target quantity.",
    createdAt: "2026-11-18T14:05:00",
    isRead: true,
  },
];

export default function NotificationsPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getFarmerNotifications)
  onLoadNotifications,
  // [FRONTEND -> BACKEND] Callbacks from apiClient.js (markNotificationRead / markAllNotificationsRead)
  onMarkRead,
  onMarkAllRead,
}) {
  // [BACKEND -> FRONTEND] Stores notification records returned by backend
  const [notifications, setNotifications] = useState(
    USE_SAMPLE_DATA ? SAMPLE_NOTIFICATIONS : [],
  );

  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadNotifications) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // [FRONTEND <-> BACKEND] Fetch authenticated farmer notifications
  useEffect(() => {
    if (!onLoadNotifications || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const loadNotifications = async () => {
      try {
        setIsLoading(true);
        setError("");

        const data = await onLoadNotifications();

        if (!cancelled) {
          // [BACKEND -> FRONTEND]
          // Expected response: { notifications: [...] }
          // Each record: { id, title, message, isRead, createdAt }
          // PROVISIONAL: confirm field names with backend teammate
          const records = Array.isArray(data)
            ? data
            : data?.notifications || [];

          setNotifications(records);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "Failed to load notifications.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadNotifications();

    return () => {
      cancelled = true;
    };
  }, [onLoadNotifications, reloadKey]);

  const hasNotifications = notifications.length > 0;
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const [actionError, setActionError] = useState("");

  // Marked as read on screen at once; put back if the server refuses
  const setRead = (ids, isRead) =>
    setNotifications((list) =>
      list.map((n) => (ids.includes(n.id) ? { ...n, isRead } : n)),
    );

  const handleMarkRead = async (id) => {
    setActionError("");
    setRead([id], true);
    if (!onMarkRead || USE_SAMPLE_DATA) return;
    try {
      await onMarkRead(id);
    } catch (err) {
      setRead([id], false);
      setActionError(err?.message || "Could not mark the notification as read.");
    }
  };

  const handleMarkAllRead = async () => {
    const ids = notifications.filter((n) => !n.isRead).map((n) => n.id);
    if (!ids.length) return;
    setActionError("");
    setRead(ids, true);
    if (!onMarkAllRead || USE_SAMPLE_DATA) return;
    try {
      await onMarkAllRead();
    } catch (err) {
      setRead(ids, false);
      setActionError(err?.message || "Could not mark notifications as read.");
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-80px)] w-full max-w-md flex-col bg-white px-5 pt-5 md:max-w-2xl md:bg-transparent md:pt-8">
      {/* Page Header */}
      <div className="mb-5 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#080808]">
            Notifications
          </h1>
          {!isLoading && !error && hasNotifications && (
            <p className="mt-0.5 text-xs text-neutral-500">
              {unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
            </p>
          )}
        </div>
        {!isLoading && !error && unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-100 transition cursor-pointer"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark all as read
          </button>
        )}
      </div>

      {actionError && (
        <p role="alert" className="mb-3 text-xs text-red-600">
          {actionError}
        </p>
      )}

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner className="mb-3" />

      {isLoading && <LoadingState message="Loading notifications..." />}

      {!isLoading && error && (
        <ErrorState
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      )}

      {!isLoading && !error && !hasNotifications && (
        <EmptyState
          image={notificationImage}
          title="No new notifications"
          text="You've got a blank slate (for now). We will let you know when updates arrive."
        />
      )}

      {!isLoading && !error && hasNotifications && (
        <NotificationList
          notifications={notifications}
          onMarkRead={handleMarkRead}
        />
      )}
    </div>
  );
}
