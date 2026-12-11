import { useEffect, useState } from "react";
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

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-80px)] w-full max-w-md flex-col bg-white px-5 pt-5 md:max-w-2xl md:pt-8">
      {/* Page Header */}
      <div className="mb-5">
        <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#080808]">
          Notifications
        </h1>
      </div>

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
        <NotificationList notifications={notifications} />
      )}
    </div>
  );
}
