import { useEffect, useState } from "react";
import { USE_SAMPLE_DATA } from "../config";
import {
  ACCOUNT_STATUS_EVENT,
  getStoredAccountStatus,
  refreshAccountStatus,
} from "../services/apiClient";

// Refresh from the server at most once per page load (and whenever a page asks again after this window)
let lastRefresh = 0;
const REFRESH_EVERY_MS = 60_000;

/**
 * The signed-in farmer's account status. Unverified farmers may browse every page, but only a verified
 * account can reserve equipment, join pools or send requests (the backend enforces the same rule).
 * The status is re-read from GET /api/auth/me, so a farmer verified while logged in is unlocked without
 * logging out again.
 */
export default function useAccountStatus() {
  const [status, setStatus] = useState(() =>
    USE_SAMPLE_DATA ? "verified" : getStoredAccountStatus(),
  );

  useEffect(() => {
    if (USE_SAMPLE_DATA) return undefined;
    const onChange = () => setStatus(getStoredAccountStatus());
    window.addEventListener(ACCOUNT_STATUS_EVENT, onChange);
    if (Date.now() - lastRefresh > REFRESH_EVERY_MS) {
      lastRefresh = Date.now();
      refreshAccountStatus().catch(() => {
        lastRefresh = 0; // try again on the next page
      });
    }
    return () => window.removeEventListener(ACCOUNT_STATUS_EVENT, onChange);
  }, []);

  return {
    status,
    isVerified: status === "verified",
    // pending_verification / needs_review / rejected / unknown: look, but do not act
    isBrowsingOnly: status !== "verified",
  };
}
