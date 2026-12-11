import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import useGoBack from "../../hooks/useGoBack";
import gardenArtwork from "../../assets/landing-icon.jpeg";
import passwordUpdatedIcon from "../../assets/success-icon.png";
import { USE_SAMPLE_DATA } from "../../config";

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 30;

// Stacks two versions in the same grid cell. The hidden one still takes up
// space, so the block is always as tall as the taller version and nothing
// jumps when the step changes.
function StepSwap({ showFirst, first, second, className = "" }) {
  return (
    <div className={`grid ${className}`}>
      <div
        className={`col-start-1 row-start-1 ${showFirst ? "" : "invisible"}`}
      >
        {first}
      </div>
      <div
        className={`col-start-1 row-start-1 ${showFirst ? "invisible" : ""}`}
      >
        {second}
      </div>
    </div>
  );
}

// A TypeError from fetch means the server could not be reached at all
const friendlyError = (err, fallback) =>
  err instanceof TypeError
    ? "Cannot reach the server. Please check your connection and try again."
    : err?.message || fallback;

export default function ResetPasswordPage({
  // [FRONTEND -> BACKEND] Step 1: requestPasswordReset (apiClient.js) sends ID + contact number to trigger SMS OTP
  onRequestReset,
  // [FRONTEND -> BACKEND] Step 2: verifyResetCode (apiClient.js) verifies the 6-digit code
  onVerifyResetCode,
  // [FRONTEND -> BACKEND] Step 3: completePasswordReset (apiClient.js) saves the new password
  onCompleteReset,
  onBackToLogin,
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const role = searchParams.get("role") === "admin" ? "admin" : "farmer";
  const isFarmer = role === "farmer";

  // Steps: "request" -> "verify" -> "newPassword" -> "done"
  const [step, setStep] = useState("request");

  // Step 1 fields
  const [identifier, setIdentifier] = useState("");
  const [contactNumber, setContactNumber] = useState("");

  // Step 2: 6-digit verification code
  const [codeDigits, setCodeDigits] = useState(Array(OTP_LENGTH).fill(""));
  const [resendSeconds, setResendSeconds] = useState(RESEND_COOLDOWN_SECONDS);
  const inputRefs = useRef([]);

  // [BACKEND -> FRONTEND] Optional reset token returned by the backend after OTP verification
  const [resetToken, setResetToken] = useState("");

  // Step 3: new password fields
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  // [BACKEND -> FRONTEND] Validation or backend error message
  const [error, setError] = useState("");
  const [imageFailed, setImageFailed] = useState(false);

  const fullCode = codeDigits.join("");
  const isCodeComplete =
    codeDigits.every((digit) => digit !== "") && fullCode.length === OTP_LENGTH;

  // Spaces removed before sending, so "0917 123 4567" goes out as "09171234567"
  const cleanContact = contactNumber.replace(/\s+/g, "");

  const goBack = useGoBack(`/login?role=${role}`);

  // Resend countdown timer active during the "verify" step
  useEffect(() => {
    if (step !== "verify" || resendSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step, resendSeconds]);

  // Focus the first code box when the verify step opens
  useEffect(() => {
    if (step === "verify") inputRefs.current[0]?.focus();
  }, [step]);

  // Runs a backend call with the busy flag and the "server waking up" note.
  // Free-tier backends can take 30-60s to wake up, so tell the user it's not frozen.
  const runRequest = async (task) => {
    setIsSubmitting(true);
    setIsSlow(false);
    const slowTimer = setTimeout(() => setIsSlow(true), 4000);
    try {
      return await task();
    } finally {
      clearTimeout(slowTimer);
      setIsSlow(false);
      setIsSubmitting(false);
    }
  };

  const handleBackNavigation = () => {
    setError("");
    if (step === "verify") {
      setStep("request");
      return;
    }
    if (step === "newPassword") {
      setStep("verify");
      return;
    }
    if (onBackToLogin) {
      onBackToLogin(role);
    } else {
      goBack();
    }
  };

  // Step 1: Request SMS code from backend
  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedId = identifier.trim();

    if (!trimmedId || !cleanContact) {
      setError(
        isFarmer
          ? "Please enter your farmer ID and registered contact number."
          : "Please enter your admin ID and registered contact number.",
      );
      return;
    }

    // Format check only; the backend checks the number against the account
    if (!/^09\d{9}$/.test(cleanContact)) {
      setError("Enter a valid mobile number, like 09XX XXX XXXX.");
      return;
    }

    setError("");

    // Design preview (VITE_USE_SAMPLE_DATA=true in .env): skip the backend completely
    if (!USE_SAMPLE_DATA) {
      if (!onRequestReset) {
        setError("Password reset is not connected to the server yet.");
        return;
      }

      try {
        await runRequest(() =>
          // [FRONTEND <-> BACKEND] POST /api/auth/reset-password  { role, identifier, contactNumber }
          // Backend validates the account + contactNumber and sends a 6-digit SMS via Semaphore.
          onRequestReset({
            role,
            identifier: trimmedId,
            contactNumber: cleanContact,
          }),
        );
      } catch (err) {
        // [BACKEND -> FRONTEND] Show error returned by the backend
        setError(friendlyError(err, "Something went wrong. Please try again."));
        return;
      }
    }

    setCodeDigits(Array(OTP_LENGTH).fill(""));
    setResendSeconds(RESEND_COOLDOWN_SECONDS);
    setStep("verify");
  };

  // OTP Box Handlers
  const handleDigitChange = (index, rawValue) => {
    const cleanDigit = rawValue.replace(/\D/g, "").slice(-1);
    const updated = [...codeDigits];
    updated[index] = cleanDigit;
    setCodeDigits(updated);
    if (error) setError("");

    if (cleanDigit && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index, e) => {
    if (e.key === "Backspace" && !codeDigits[index] && index > 0) {
      const updated = [...codeDigits];
      updated[index - 1] = "";
      setCodeDigits(updated);
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleDigitPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);
    if (!pasted) return;

    const updated = Array(OTP_LENGTH).fill("");
    pasted.split("").forEach((char, idx) => {
      updated[idx] = char;
    });
    setCodeDigits(updated);
    if (error) setError("");

    const focusIndex = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIndex]?.focus();
  };

  // Step 2a: Resend SMS code
  const handleResendCode = async () => {
    if (resendSeconds > 0 || isSubmitting) return;
    setError("");

    if (!USE_SAMPLE_DATA) {
      if (!onRequestReset) {
        setError("Password reset is not connected to the server yet.");
        return;
      }

      try {
        await runRequest(() =>
          // [FRONTEND <-> BACKEND] Re-triggers the SMS OTP via POST /api/auth/reset-password
          onRequestReset({
            role,
            identifier: identifier.trim(),
            contactNumber: cleanContact,
          }),
        );
      } catch (err) {
        setError(
          friendlyError(err, "Could not resend code. Please try again."),
        );
        return;
      }
    }

    setCodeDigits(Array(OTP_LENGTH).fill(""));
    setResendSeconds(RESEND_COOLDOWN_SECONDS);
    inputRefs.current[0]?.focus();
  };

  // Step 2b: Verify 6-digit SMS code with backend
  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!isCodeComplete || isSubmitting) return;

    setError("");

    if (!USE_SAMPLE_DATA) {
      if (!onVerifyResetCode) {
        setError("Password reset is not connected to the server yet.");
        return;
      }

      try {
        // [FRONTEND <-> BACKEND] POST /api/auth/verify-reset-code  { role, identifier, contactNumber, code }
        // [BACKEND -> FRONTEND] Optionally returns { resetToken }
        const response = await runRequest(() =>
          onVerifyResetCode({
            role,
            identifier: identifier.trim(),
            contactNumber: cleanContact,
            code: fullCode,
          }),
        );

        if (response?.resetToken) {
          // Keep the temporary token for the final password update
          setResetToken(response.resetToken);
        }
      } catch (err) {
        // [BACKEND -> FRONTEND] Invalid or expired code message from the backend
        setError(friendlyError(err, "Invalid or expired verification code."));
        return;
      }
    }

    setStep("newPassword");
  };

  // Step 3: Submit new password to backend
  const handleNewPasswordSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    // Basic checks only; the backend enforces the real password rules
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError("");

    if (!USE_SAMPLE_DATA) {
      if (!onCompleteReset) {
        setError("Password reset is not connected to the server yet.");
        return;
      }

      try {
        await runRequest(() =>
          // [FRONTEND <-> BACKEND] POST /api/auth/complete-reset
          // { role, identifier, contactNumber, code, resetToken, newPassword }
          // Backend hashes newPassword and updates the account.
          onCompleteReset({
            role,
            identifier: identifier.trim(),
            contactNumber: cleanContact,
            code: fullCode,
            resetToken,
            newPassword,
          }),
        );
      } catch (err) {
        // [BACKEND -> FRONTEND] Show error returned by the backend
        setError(
          friendlyError(err, "Could not update password. Please try again."),
        );
        return;
      }
    }

    // Clear everything sensitive before leaving the form
    setNewPassword("");
    setConfirmPassword("");
    setCodeDigits(Array(OTP_LENGTH).fill(""));
    setResetToken("");
    setStep("done");
  };

  const formattedTimer = `00:${String(resendSeconds).padStart(2, "0")}`;

  // One status line for every step. It is always rendered, so the form doesn't
  // jump when an error or the "server waking up" note appears.
  const statusLine = (
    <p
      role={error ? "alert" : "status"}
      className={`min-h-4 text-xs ${
        error ? "font-medium text-red-600" : "text-neutral-500"
      }`}
    >
      {error ||
        (isSlow ? "Waking up the server, this can take up to a minute..." : "")}
    </p>
  );

  return (
    <div className="min-h-dvh bg-white md:bg-[#f7f8f6] text-[#080808] flex flex-col">
      {/* Desktop Brand Bar */}
      <header className="hidden md:flex mx-auto h-20 w-full max-w-5xl shrink-0 items-center justify-between px-9">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="text-[22px] font-bold tracking-[-0.03em] hover:text-[#39733f] cursor-pointer"
        >
          SakaSync
        </button>
        <button
          type="button"
          onClick={handleBackNavigation}
          className="text-sm font-medium text-[#60605d] hover:text-black cursor-pointer"
        >
          &larr;{" "}
          {step === "request" || step === "done" ? "Back to log in" : "Back"}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex md:items-center justify-center px-6 pt-6 pb-8 md:py-10">
        <div className="w-full max-w-md md:max-w-4xl md:grid md:grid-cols-2 md:overflow-hidden md:rounded-[28px] md:border md:border-[#1b1b1b] md:bg-white md:shadow-sm">
          {/* Left Column */}
          <div className="flex flex-col justify-between md:p-10 lg:p-12">
            <div>
              {/* Mobile Circular Back Button */}
              {step !== "done" && (
                <div className="mb-7 md:hidden">
                  <button
                    type="button"
                    onClick={handleBackNavigation}
                    aria-label="Go back"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#f4f4f2] text-neutral-800 hover:bg-[#e8e8e5] active:scale-95 transition cursor-pointer"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-4.5 w-4.5"
                      aria-hidden="true"
                    >
                      <path d="M19 12H5" />
                      <path d="m12 19-7-7 7-7" />
                    </svg>
                  </button>
                </div>
              )}

              {/* Sample label so a preview is never mistaken for a real reset */}
              {USE_SAMPLE_DATA && step !== "done" && (
                <p className="mb-4 rounded-full bg-[#f4f4f2] px-3 py-1 text-center text-[11px] text-neutral-500">
                  Sample data (backend not connected). Enter any 6 digits.
                </p>
              )}

              {/* STEP 1: Enter ID & Contact Number */}
              {step === "request" && (
                <>
                  <h1 className="text-[26px] sm:text-[28px] font-semibold md:font-bold tracking-[-0.02em] leading-tight text-[#080808]">
                    Reset your password
                  </h1>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#60605d]">
                    {isFarmer
                      ? "Enter your farmer ID and the contact number registered to your account."
                      : "Enter your admin ID and the contact number registered to your account."}
                  </p>

                  <form
                    onSubmit={handleRequestSubmit}
                    className="mt-6 space-y-5"
                  >
                    <div>
                      <label
                        htmlFor="reset-identifier"
                        className="block text-sm font-semibold text-neutral-900 mb-1.5"
                      >
                        {isFarmer ? "Farmer ID" : "Admin ID"}
                      </label>
                      <input
                        id="reset-identifier"
                        name="identifier"
                        type="text"
                        inputMode="text"
                        autoComplete="username"
                        placeholder={
                          isFarmer
                            ? "Enter your farmer ID"
                            : "Enter your admin ID"
                        }
                        value={identifier}
                        onChange={(e) => {
                          setIdentifier(e.target.value);
                          if (error) setError("");
                        }}
                        required
                        className="w-full h-12 px-4 rounded-xl border border-neutral-200 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36] transition"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reset-contact"
                        className="block text-sm font-semibold text-neutral-900 mb-1.5"
                      >
                        Contact number
                      </label>
                      <input
                        id="reset-contact"
                        name="contactNumber"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="09XX XXX XXXX"
                        value={contactNumber}
                        onChange={(e) => {
                          setContactNumber(e.target.value.slice(0, 13));
                          if (error) setError("");
                        }}
                        required
                        className="w-full h-12 px-4 rounded-xl border border-neutral-200 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36] transition"
                      />
                    </div>

                    {statusLine}

                    <p className="text-center text-[13px] text-[#60605d]">
                      A code will be sent to your registered number.
                    </p>

                    <div className="pt-1">
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`w-full h-12 rounded-full text-sm font-semibold transition active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${
                          isFarmer
                            ? "bg-[#D9F8D9] hover:bg-[#c5f2c5] text-neutral-900"
                            : "bg-black hover:bg-neutral-800 text-white"
                        }`}
                      >
                        {isSubmitting ? "Sending..." : "Send reset code"}
                      </button>
                    </div>
                  </form>
                </>
              )}

              {/* STEP 2: Enter 6-Digit Verification Code */}
              {step === "verify" && (
                <>
                  <h1 className="text-[26px] sm:text-[28px] font-semibold md:font-bold tracking-[-0.02em] leading-tight text-[#080808]">
                    Enter reset code
                  </h1>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#60605d]">
                    Enter the 6-digit code sent to your registered contact
                    number.
                  </p>

                  <form onSubmit={handleVerifySubmit} className="mt-6">
                    <span className="block text-sm font-semibold text-neutral-900 mb-2.5">
                      Verification code
                    </span>

                    {/* [FRONTEND -> BACKEND] 6-digit OTP collected and sent as `code` */}
                    <div
                      className="grid grid-cols-6 gap-2 sm:gap-2.5"
                      onPaste={handleDigitPaste}
                    >
                      {codeDigits.map((digit, index) => (
                        <input
                          key={index}
                          ref={(el) => {
                            inputRefs.current[index] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={1}
                          autoComplete={index === 0 ? "one-time-code" : "off"}
                          aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
                          value={digit}
                          onChange={(e) =>
                            handleDigitChange(index, e.target.value)
                          }
                          onKeyDown={(e) => handleDigitKeyDown(index, e)}
                          className="h-13 sm:h-14 w-full rounded-xl border border-neutral-300 bg-neutral-50/70 text-center text-xl font-semibold text-neutral-900 focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition"
                        />
                      ))}
                    </div>

                    {/* Resend Row */}
                    <div className="mt-4 flex items-center justify-between text-xs sm:text-[13px]">
                      <span className="text-[#60605d]">
                        Didn&apos;t receive a code?
                      </span>
                      {resendSeconds > 0 ? (
                        <span className="font-medium text-[#60605d] tabular-nums">
                          Resend in {formattedTimer}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleResendCode}
                          disabled={isSubmitting}
                          className="font-semibold text-black underline underline-offset-2 hover:text-neutral-700 cursor-pointer"
                        >
                          Resend code
                        </button>
                      )}
                    </div>

                    <div className="mt-3">{statusLine}</div>

                    <div className="mt-3">
                      <button
                        type="submit"
                        disabled={!isCodeComplete || isSubmitting}
                        className={`w-full h-12 rounded-full text-sm font-semibold transition ${
                          !isCodeComplete || isSubmitting
                            ? "bg-neutral-200 text-neutral-500 cursor-not-allowed"
                            : isFarmer
                              ? "bg-[#D9F8D9] hover:bg-[#c5f2c5] text-neutral-900 active:scale-[0.99] cursor-pointer"
                              : "bg-black hover:bg-neutral-800 text-white active:scale-[0.99] cursor-pointer"
                        }`}
                      >
                        {isSubmitting ? "Verifying..." : "Verify code"}
                      </button>
                    </div>

                    {/* Always rendered (invisible when complete) so the card doesn't resize */}
                    <p
                      className={`mt-3 text-center text-xs text-[#60605d] ${
                        isCodeComplete ? "invisible" : ""
                      }`}
                    >
                      Enter all 6 digits to continue.
                    </p>
                  </form>
                </>
              )}

              {/* STEP 3: Set New Password */}
              {step === "newPassword" && (
                <>
                  <h1 className="text-[26px] sm:text-[28px] font-semibold md:font-bold tracking-[-0.02em] leading-tight text-[#080808]">
                    Create new password
                  </h1>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#60605d]">
                    Choose a new password for{" "}
                    <span className="font-semibold text-black">
                      {identifier}
                    </span>
                    .
                  </p>

                  <form
                    onSubmit={handleNewPasswordSubmit}
                    className="mt-6 space-y-4"
                  >
                    <div>
                      <label
                        htmlFor="reset-new-password"
                        className="block text-sm font-semibold text-neutral-900 mb-1.5"
                      >
                        New password
                      </label>
                      <div className="relative">
                        <input
                          id="reset-new-password"
                          type={showNewPassword ? "text" : "password"}
                          autoComplete="new-password"
                          placeholder="Enter new password"
                          value={newPassword}
                          onChange={(e) => {
                            setNewPassword(e.target.value);
                            if (error) setError("");
                          }}
                          required
                          className="w-full h-12 pl-4 pr-16 rounded-xl border border-neutral-200 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36] transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={
                            showNewPassword ? "Hide password" : "Show password"
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 text-sm font-semibold text-[#2E5A36] hover:text-[#1f3f25] cursor-pointer"
                        >
                          {showNewPassword ? "Hide" : "Show"}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reset-confirm-password"
                        className="block text-sm font-semibold text-neutral-900 mb-1.5"
                      >
                        Confirm password
                      </label>
                      <input
                        id="reset-confirm-password"
                        type={showNewPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Re-enter new password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (error) setError("");
                        }}
                        required
                        className="w-full h-12 px-4 rounded-xl border border-neutral-200 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36] transition"
                      />
                    </div>

                    {statusLine}

                    <div>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`w-full h-12 rounded-full text-sm font-semibold transition active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${
                          isFarmer
                            ? "bg-[#D9F8D9] hover:bg-[#c5f2c5] text-neutral-900"
                            : "bg-black hover:bg-neutral-800 text-white"
                        }`}
                      >
                        {isSubmitting ? "Saving..." : "Reset password"}
                      </button>
                    </div>
                  </form>
                </>
              )}

              {/* STEP 4: Password Updated */}
              {step === "done" && (
                <div className="flex flex-col items-center text-center py-6 md:py-4">
                  <img
                    src={passwordUpdatedIcon}
                    alt="Password changed successfully"
                    className="mb-5 h-24 w-24 object-contain"
                  />

                  <h1 className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.02em] leading-snug text-[#080808]">
                    Your password has been changed
                  </h1>
                  <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#60605d]">
                    Login to continue our services and access equipment and
                    inputs.
                  </p>

                  {USE_SAMPLE_DATA && (
                    <p className="mt-4 rounded-full bg-[#f4f4f2] px-3 py-1 text-center text-[11px] text-neutral-500">
                      Sample data (nothing was changed)
                    </p>
                  )}

                  <div className="mt-7 w-full">
                    <button
                      type="button"
                      onClick={() => navigate(`/login?role=${role}`)}
                      className={`w-full h-12.5 rounded-full text-[15px] font-medium transition active:scale-[0.99] cursor-pointer ${
                        isFarmer
                          ? "bg-[#91f59a] hover:bg-[#7ce989] text-black"
                          : "bg-black hover:bg-neutral-800 text-white"
                      }`}
                    >
                      Go back to login
                    </button>
                  </div>
                </div>
              )}
            </div>

            <p className="mt-8 hidden md:block text-xs text-neutral-500">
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

            {/* Side text (height reserved for both versions) */}
            <StepSwap
              showFirst={step === "verify"}
              className="mt-8"
              first={
                <div className="space-y-4">
                  <span className="inline-block rounded-full border border-black bg-white px-3 py-1 text-xs font-semibold">
                    {isFarmer ? "Account Recovery" : "Admin Support"}
                  </span>
                  <h2 className="text-2xl font-bold tracking-[-0.02em] leading-snug text-[#080808]">
                    Verify your 6-digit SMS code.
                  </h2>
                  <p className="text-sm leading-relaxed text-[#4a4f4a]">
                    Codes expire shortly for your security. Enter the 6 digits
                    sent to your registered mobile number.
                  </p>
                </div>
              }
              second={
                <div className="space-y-4">
                  <span className="inline-block rounded-full border border-black bg-white px-3 py-1 text-xs font-semibold">
                    {isFarmer ? "Account Recovery" : "Admin Support"}
                  </span>
                  <h2 className="text-2xl font-bold tracking-[-0.02em] leading-snug text-[#080808]">
                    {isFarmer
                      ? "Get back to your equipment bookings quickly."
                      : "Securely recover your administrator access."}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#4a4f4a]">
                    Enter your ID and registered mobile number to receive a
                    6-digit verification code via SMS.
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
