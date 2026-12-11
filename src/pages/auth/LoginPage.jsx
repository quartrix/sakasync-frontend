import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import gardenArtwork from "../../assets/landing-icon.jpeg";
import { USE_SAMPLE_DATA } from "../../config";

// Where each role lands after a successful login
const FARMER_HOME = "/farmer/equipment"; // change to "/farmer/equipment" once the Explore page exists
const ADMIN_HOME = "/admin/dashboard"; // admin pages are not built yet

// Renders the farmer and admin versions stacked in the same grid cell.
// The hidden one still takes up space, so the block is always as tall as the
// taller version and nothing jumps when the role changes (mobile or desktop).
function RoleSwap({ isFarmer, farmer, admin, className = "" }) {
  return (
    <div className={`grid ${className}`}>
      <div className={`col-start-1 row-start-1 ${isFarmer ? "" : "invisible"}`}>
        {farmer}
      </div>
      <div className={`col-start-1 row-start-1 ${isFarmer ? "invisible" : ""}`}>
        {admin}
      </div>
    </div>
  );
}

export default function LoginPage({
  // [FRONTEND -> BACKEND] Async function passed from App.jsx (loginUser from src/services/apiClient.js)
  onLogin,
  onResetPassword,
  onRegister,
}) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const role = searchParams.get("role") === "admin" ? "admin" : "farmer";
  const isFarmer = role === "farmer";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberId, setRememberId] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [error, setError] = useState("");

  const handleRoleSwitch = (nextRole) => {
    if (nextRole === role) return;
    // replace: true so the browser Back button doesn't cycle through role switches
    setSearchParams({ role: nextRole }, { replace: true });
    // A farmer ID / password typed for one role must not be sent as the other role
    setIdentifier("");
    setPassword("");
    setShowPassword(false);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError("");

    // [FRONTEND -> BACKEND] Data collected from the login form
    // Sent as POST /api/auth/login { role, identifier, password, rememberId } by loginUser in apiClient.js
    const payload = {
      role,
      identifier: identifier.trim(),
      password,
      rememberId,
    };

    // Design preview (VITE_USE_SAMPLE_DATA=true in .env): skip the backend completely
    if (USE_SAMPLE_DATA) {
      navigate(isFarmer ? FARMER_HOME : ADMIN_HOME);
      return;
    }

    if (!onLogin) {
      setError("Login is not connected to the server yet.");
      return;
    }

    setIsSubmitting(true);
    setIsSlow(false);

    // Free-tier backends can take 30-60s to wake up, so tell the user it's not frozen
    const slowTimer = setTimeout(() => setIsSlow(true), 4000);

    try {
      // [FRONTEND <-> BACKEND] Send credentials to backend and wait for verification.
      // Expected backend response: { token, user: { role: "farmer" | "admin", ... } }
      // loginUser in apiClient.js saves the token to localStorage.
      const response = await onLogin(payload);

      // [BACKEND -> FRONTEND] Redirect based on the role confirmed by the backend
      const verifiedRole = response?.user?.role || role;
      navigate(verifiedRole === "admin" ? ADMIN_HOME : FARMER_HOME);
    } catch (err) {
      // [BACKEND -> FRONTEND] Show the error message returned by the backend (e.g., wrong password)
      // A TypeError from fetch means the server could not be reached at all
      setError(
        err instanceof TypeError
          ? "Cannot reach the server. Please check your connection and try again."
          : err?.message || "Invalid credentials. Please try again.",
      );
    } finally {
      clearTimeout(slowTimer);
      setIsSlow(false);
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    if (onResetPassword) {
      onResetPassword(role);
    } else {
      navigate(`/reset-password?role=${role}`);
    }
  };

  const handleRegisterClick = () => {
    if (onRegister) {
      onRegister();
    } else {
      navigate("/register");
    }
  };

  return (
    <div className="min-h-dvh bg-white md:bg-[#f7f8f6] text-[#080808] flex flex-col">
      {/* Top Brand Bar (matches LandingPage) */}
      <header className="mx-auto flex h-20 w-full max-w-5xl shrink-0 items-center justify-between px-6 sm:px-9">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="text-[22px] font-bold tracking-[-0.03em] hover:text-[#39733f] cursor-pointer"
        >
          SakaSync
        </button>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="text-sm font-medium text-[#60605d] hover:text-black cursor-pointer"
        >
          &larr; Back to home
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-6 py-4 md:py-10">
        <div className="w-full max-w-md md:max-w-4xl md:grid md:grid-cols-2 md:overflow-hidden md:rounded-[28px] md:border md:border-[#1b1b1b] md:bg-white md:shadow-sm">
          {/* Left Column: Login Form */}
          <div className="flex flex-col justify-between py-4 md:p-10 lg:p-12">
            <div>
              {/* Role Toggle */}
              <div className="mb-7 inline-flex w-full rounded-[10px] border border-black bg-[#f5f5f3] p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => handleRoleSwitch("farmer")}
                  className={`flex-1 py-2 rounded-[7px] transition cursor-pointer ${
                    isFarmer
                      ? "bg-[#91f59a] text-black shadow-2xs"
                      : "text-[#60605d] hover:text-black"
                  }`}
                >
                  Farmer
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleSwitch("admin")}
                  className={`flex-1 py-2 rounded-[7px] transition cursor-pointer ${
                    !isFarmer
                      ? "bg-black text-white shadow-2xs"
                      : "text-[#60605d] hover:text-black"
                  }`}
                >
                  Administrator
                </button>
              </div>

              {/* Heading + description (height reserved for both roles) */}
              <RoleSwap
                isFarmer={isFarmer}
                farmer={
                  <>
                    <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.03em] leading-tight text-[#080808]">
                      Welcome back
                    </h1>
                    <p className="mt-2 text-sm text-[#60605d]">
                      Log in with your Farmer ID to manage equipment
                      reservations and bulk pools.
                    </p>
                  </>
                }
                admin={
                  <>
                    <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.03em] leading-tight text-[#080808]">
                      Admin sign in
                    </h1>
                    <p className="mt-2 text-sm text-[#60605d]">
                      Log in with your administrator credentials to manage
                      cooperative operations.
                    </p>
                  </>
                }
              />

              <form onSubmit={handleSubmit} className="mt-7 space-y-5">
                {/* Farmer ID / Admin ID */}
                <div>
                  <label
                    htmlFor="user-identifier"
                    className="block text-sm font-semibold text-neutral-900 mb-1.5"
                  >
                    {isFarmer ? "Farmer ID" : "Admin ID or Email"}
                  </label>
                  <input
                    id="user-identifier"
                    name="identifier"
                    type="text"
                    inputMode="text"
                    autoComplete="username"
                    placeholder={
                      isFarmer ? "example 23-23456" : "example ADM-001"
                    }
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    required
                    className="w-full h-12 px-4 rounded-[10px] border border-neutral-300 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/25 focus:border-black transition"
                  />
                </div>

                {/* Password */}
                <div>
                  <label
                    htmlFor="password"
                    className="block text-sm font-semibold text-neutral-900 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full h-12 pl-4 pr-16 rounded-[10px] border border-neutral-300 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/25 focus:border-black transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 text-sm font-semibold text-[#2E5A36] hover:text-[#1f3f25] focus:outline-none cursor-pointer"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                {/* [BACKEND -> FRONTEND] Login error from backend, or a "server waking up" note.
                    The line is always rendered so the form doesn't jump when a message appears. */}
                <p
                  role={error ? "alert" : "status"}
                  className={`min-h-4 text-xs font-medium ${
                    error ? "text-red-600" : "text-neutral-500"
                  }`}
                >
                  {error ||
                    (isSlow
                      ? "Waking up the server, this can take up to a minute..."
                      : "")}
                </p>

                {/* Remember ID & Reset password */}
                <div className="flex items-center justify-between pt-0.5">
                  <label
                    htmlFor="remember-id"
                    className="inline-flex items-center gap-2.5 cursor-pointer select-none"
                  >
                    <input
                      id="remember-id"
                      type="checkbox"
                      checked={rememberId}
                      onChange={(e) => setRememberId(e.target.checked)}
                      className="h-4 w-4 rounded border-neutral-400 text-[#2E5A36] focus:ring-emerald-700/30"
                    />
                    <span className="text-sm font-medium text-neutral-800">
                      {isFarmer ? "Remember ID" : "Remember admin ID"}
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-sm font-medium text-neutral-900 underline underline-offset-2 hover:text-neutral-700 cursor-pointer"
                  >
                    Reset password
                  </button>
                </div>

                {/* Submit */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`w-full h-12.5 rounded-[10px] text-[15px] font-semibold transition active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${
                      isFarmer
                        ? "bg-[#91f59a] hover:bg-[#7ce989] text-black"
                        : "bg-black hover:bg-neutral-800 text-white"
                    }`}
                  >
                    {isSubmitting
                      ? "Logging in..."
                      : isFarmer
                        ? "Log in"
                        : "Log in as Admin"}
                  </button>
                </div>
              </form>

              {/* Register prompt (farmers) / note (admins): same space for both roles */}
              <RoleSwap
                isFarmer={isFarmer}
                className="mt-6"
                farmer={
                  <p className="text-center text-sm text-[#656560]">
                    New to the cooperative?{" "}
                    <button
                      type="button"
                      onClick={handleRegisterClick}
                      className="font-semibold text-black underline underline-offset-2 hover:text-neutral-700 cursor-pointer"
                    >
                      Create a farmer account
                    </button>
                  </p>
                }
                admin={
                  <p className="text-center text-sm text-[#656560]">
                    Admin access is set up by the cooperative office.
                  </p>
                }
              />
            </div>

            <p className="mt-8 text-center md:text-left text-xs text-neutral-500">
              Need help? Contact your cooperative office.
            </p>
          </div>

          {/* Right Column: Desktop Visual & Cooperative Context */}
          <div className="hidden md:flex md:flex-col md:justify-between bg-[#eef7ee] border-l border-[#1b1b1b] p-10">
            <div className="overflow-hidden rounded-[20px] border border-[#1b1b1b] bg-[#d8dade] aspect-[16/10]">
              {!imageFailed ? (
                <img
                  src={gardenArtwork}
                  alt="SakaSync cooperative equipment and farming illustration"
                  onError={() => setImageFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center bg-[#dcefd2] text-sm font-semibold text-[#2E5A36]">
                  SakaSync Cooperative
                </div>
              )}
            </div>

            {/* Role description (height reserved for both roles) */}
            <RoleSwap
              isFarmer={isFarmer}
              className="mt-8"
              farmer={
                <div className="space-y-4">
                  <span className="inline-block rounded-full border border-black bg-white px-3 py-1 text-xs font-semibold">
                    Farmer Portal
                  </span>
                  <h2 className="text-2xl font-bold tracking-[-0.02em] leading-snug text-[#080808]">
                    Book shared machinery and join wholesale input pools.
                  </h2>
                  <p className="text-sm leading-relaxed text-[#4a4f4a]">
                    Check real-time equipment calendars, lock in rental dates,
                    and receive SMS updates on your reservations.
                  </p>
                </div>
              }
              admin={
                <div className="space-y-4">
                  <span className="inline-block rounded-full border border-black bg-white px-3 py-1 text-xs font-semibold">
                    Cooperative Administration
                  </span>
                  <h2 className="text-2xl font-bold tracking-[-0.02em] leading-snug text-[#080808]">
                    Verify members, schedule equipment, and track bulk orders.
                  </h2>
                  <p className="text-sm leading-relaxed text-[#4a4f4a]">
                    Review incoming reservation requests, approve farmer
                    accounts, and monitor cooperative pool targets in one place.
                  </p>
                </div>
              }
            />
          </div>
        </div>
      </main>
    </div>
  );
}
