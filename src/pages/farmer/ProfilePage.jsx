import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import MessageBanner from "../../components/MessageBanner";
import { ChevronRightIcon } from "../../components/Icons";

// Sample profile shown ONLY when VITE_USE_SAMPLE_DATA=true
const SAMPLE_PROFILE = {
  fullName: "Juan Dela Cruz",
  membershipStatus: "Non-member",
};

const ROW_CLASS =
  "flex w-full items-center justify-between py-3.5 px-1 text-left text-[15px] font-medium cursor-pointer";
const LIST_CLASS =
  "divide-y divide-neutral-100 md:rounded-2xl md:border md:border-neutral-200 md:bg-white md:px-4";

// One tappable row with a chevron
function MenuRow({ label, onClick, danger = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${ROW_CLASS} ${
        danger
          ? "text-red-600 hover:text-red-700"
          : "text-neutral-900 hover:text-black"
      }`}
    >
      <span>{label}</span>
      <ChevronRightIcon className="h-4.5 w-4.5 shrink-0 text-neutral-600" />
    </button>
  );
}

export default function ProfilePage({
  // [FRONTEND -> BACKEND] Async callback from apiClient.js (getFarmerProfile) to load profile
  onLoadProfile,
  // [FRONTEND -> BACKEND] Async callback from apiClient.js (logoutUser) to log out
  onLogout,
  initialUser = null,
}) {
  const navigate = useNavigate();

  // [BACKEND -> FRONTEND] Holds profile data returned by the backend
  const [profile, setProfile] = useState(
    initialUser || (USE_SAMPLE_DATA ? SAMPLE_PROFILE : {}),
  );
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadProfile) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");

  useEffect(() => {
    if (!onLoadProfile || USE_SAMPLE_DATA) return;

    let cancelled = false;
    setIsLoading(true);
    setError("");

    // [FRONTEND <-> BACKEND] Fetch authenticated farmer profile from GET /api/farmer/profile
    onLoadProfile()
      .then((data) => {
        if (!cancelled && data) {
          // [BACKEND -> FRONTEND] Display server-returned name & membership status
          setProfile(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.message || "Failed to load profile.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [onLoadProfile]);

  const handleLogout = async () => {
    try {
      // [FRONTEND -> BACKEND] Notify backend session logout (POST /api/auth/logout)
      if (!USE_SAMPLE_DATA) await onLogout?.();
    } finally {
      // Clear local session token and return to login
      localStorage.removeItem("token");
      navigate("/login?role=farmer");
    }
  };

  const hasProfile = Boolean(profile?.fullName);
  const displayName = profile?.fullName || "Farmer";
  const membershipLabel = profile?.membershipStatus || "";
  const initialLetter = displayName.trim().charAt(0).toUpperCase() || "F";

  return (
    <div className="mx-auto w-full max-w-md md:max-w-2xl px-5 pt-5 md:pt-8">
      {/* Top Bar */}
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-[28px] font-bold tracking-[-0.02em] text-[#080808]">
          Profile
        </h1>
      </div>

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner />

      <MessageBanner type="error">{error}</MessageBanner>

      {/* [BACKEND -> FRONTEND] User Identity Card */}
      <section className="rounded-3xl border border-neutral-100 bg-white px-6 py-7 text-center shadow-[0_6px_24px_rgba(0,0,0,0.06)]">
        <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-[#242424] text-4xl font-medium text-white">
          {isLoading ? "..." : hasProfile ? initialLetter : "?"}
        </div>
        <h2 className="mt-4 text-xl font-semibold text-neutral-900">
          {isLoading
            ? "Loading profile..."
            : hasProfile
              ? displayName
              : "Profile unavailable"}
        </h2>
        {!isLoading && hasProfile && membershipLabel && (
          <p className="mt-1 text-sm text-neutral-600">{membershipLabel}</p>
        )}
      </section>

      {/* General Section */}
      <section className="mt-7">
        <h3 className="px-1 pb-2 text-sm font-medium text-neutral-500">
          General
        </h3>
        <div className={LIST_CLASS}>
          <MenuRow
            label="Settings"
            onClick={() => navigate("/farmer/settings")}
          />
          <MenuRow
            label="Account settings"
            onClick={() => navigate("/farmer/account-settings")}
          />
        </div>
      </section>

      <hr className="my-3 border-neutral-200 md:hidden" />

      {/* Terms and policies Section */}
      <section className="mt-4 md:mt-6">
        <h3 className="px-1 pb-2 text-sm font-medium text-neutral-500">
          Terms and policies
        </h3>
        <div className={LIST_CLASS}>
          <MenuRow
            label="Privacy"
            onClick={() => navigate("/farmer/privacy")}
          />
          <MenuRow label="Legal" onClick={() => navigate("/farmer/legal")} />
          <MenuRow label="Log out" onClick={handleLogout} danger />
        </div>
      </section>
    </div>
  );
}
