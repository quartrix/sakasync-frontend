import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { USE_SAMPLE_DATA, KYC_PHOTOS_ENABLED } from "../../config";
import useGoBack from "../../hooks/useGoBack";

const CURRENT_YEAR = new Date().getFullYear();
const MAX_IMAGE_MB = 10; // confirm the gateway's upload size limit with your backend teammate

// Sample result shown ONLY when VITE_USE_SAMPLE_DATA=true.
// The age here is fake preview data; the real age is always computed by the backend.
const SAMPLE_RESULT = {
  age: 27,
  farmerId: "26-00123",
  kycStatus: "Under review",
};

export default function RegisterPage({
  // [FRONTEND -> BACKEND] Async function passed from App.jsx (registerFarmer from src/services/apiClient.js)
  onRegister,
  // [FRONTEND -> BACKEND] Texts a 6-digit code to the number (requestPhoneCode from apiClient.js)
  onRequestPhoneCode,
  onBackToLogin,
  computedAge = null,
}) {
  const navigate = useNavigate();

  const goBack = useGoBack("/farmer/equipment");

  const [fullName, setFullName] = useState("");
  const [farmerId, setFarmerId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [birthYear, setBirthYear] = useState("");
  const [sex, setSex] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [address, setAddress] = useState("");

  // Mobile number verification: a code is texted to the number and must be entered before registering
  const [phoneCode, setPhoneCode] = useState("");
  const [codeSentTo, setCodeSentTo] = useState(""); // the number the current code was sent to
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [codeNotice, setCodeNotice] = useState("");
  const [codeError, setCodeError] = useState("");
  const [resendIn, setResendIn] = useState(0); // seconds until another code may be requested

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const cleanContactNumber = contactNumber.replace(/[\s-]+/g, "");
  const codeMatchesNumber = !!codeSentTo && codeSentTo === cleanContactNumber;

  const handleSendCode = async () => {
    if (isSendingCode || resendIn > 0) return;
    if (!/^09\d{9}$/.test(cleanContactNumber)) {
      setCodeError("Enter a valid mobile number, like 09XX XXX XXXX, first.");
      return;
    }
    setCodeError("");
    setCodeNotice("");
    if (USE_SAMPLE_DATA) {
      setCodeSentTo(cleanContactNumber);
      setCodeNotice("Preview mode: enter any 6 digits.");
      setResendIn(60);
      return;
    }
    if (!onRequestPhoneCode) {
      setCodeError("Number verification is not connected to the server yet.");
      return;
    }
    setIsSendingCode(true);
    try {
      const r = await onRequestPhoneCode(cleanContactNumber);
      setCodeSentTo(cleanContactNumber);
      setPhoneCode("");
      setCodeNotice(
        `We sent a 6-digit code to ${cleanContactNumber}. It expires in ${r?.ttl_minutes || 10} minutes.`,
      );
      setResendIn(60);
    } catch (err) {
      setCodeError(
        err instanceof TypeError
          ? "Cannot reach the server. Please check your connection and try again."
          : err?.message || "Could not send the code. Please try again.",
      );
    } finally {
      setIsSendingCode(false);
    }
  };

  // KYC files (collected on frontend, verified by backend)
  const [idDocument, setIdDocument] = useState(null);
  const [selfiePhoto, setSelfiePhoto] = useState(null);
  const [idPreviewUrl, setIdPreviewUrl] = useState("");
  const [selfiePreviewUrl, setSelfiePreviewUrl] = useState("");
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // [BACKEND -> FRONTEND] Registration result: { age, farmerId, kycStatus }
  const [backendResult, setBackendResult] = useState(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const displayAge = backendResult?.age ?? computedAge;

  // Manage object URLs cleanly for image previews
  useEffect(() => {
    if (!idDocument) {
      setIdPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(idDocument);
    setIdPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [idDocument]);

  useEffect(() => {
    if (!selfiePhoto) {
      setSelfiePreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(selfiePhoto);
    setSelfiePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selfiePhoto]);

  const stopLiveCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    if (isCameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [isCameraOpen]);

  // Stop all camera tracks when leaving the page
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const startLiveCamera = async () => {
    setCameraError("");
    setError("");

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Live camera is not supported on this browser/device.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 720 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraOpen(true);
    } catch {
      setCameraError(
        "Camera permission denied or unavailable. Please allow camera access.",
      );
    }
  };

  const captureSelfie = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const capturedFile = new File([blob], "selfie-kyc.jpg", {
          type: "image/jpeg",
        });
        setSelfiePhoto(capturedFile);
        stopLiveCamera();
      },
      "image/jpeg",
      0.9,
    );
  };

  const handleBackToLogin = () => {
    stopLiveCamera();
    if (onBackToLogin) {
      onBackToLogin();
    } else {
      goBack();
    }
  };

  const handleFileSelect = (setter) => (e) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please upload a valid image file (JPG, PNG, or WebP).");
      return;
    }

    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      setError(
        `Image is too large. Please choose one under ${MAX_IMAGE_MB} MB.`,
      );
      return;
    }

    setError("");
    setter(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = fullName.trim();
    const trimmedAddress = address.trim();
    const cleanContact = contactNumber.replace(/\s+/g, "");
    const parsedYear = Number(birthYear);
    const cleanFarmerId = farmerId.trim().toUpperCase();

    if (
      !trimmedName ||
      !cleanFarmerId ||
      !password ||
      !birthYear ||
      !sex ||
      !cleanContact ||
      !trimmedAddress
    ) {
      setError("Please complete all required registration fields.");
      return;
    }

    if (
      !Number.isInteger(parsedYear) ||
      parsedYear < 1900 ||
      parsedYear > CURRENT_YEAR
    ) {
      setError(
        `Please enter a valid 4-digit birth year (1900–${CURRENT_YEAR}).`,
      );
      return;
    }

    // Same rule as the backend: 3-32 letters, digits or hyphens
    if (!/^[A-Z0-9-]{3,32}$/.test(cleanFarmerId)) {
      setError("Farmer ID must be 3-32 letters, digits or hyphens.");
      return;
    }

    // Format check only; the backend validates the number for real
    if (!/^09\d{9}$/.test(cleanContact)) {
      setError("Enter a valid mobile number, like 09XX XXX XXXX.");
      return;
    }

    // The number must be verified with the SMS code sent to it
    if (!codeMatchesNumber) {
      setError(
        "Please verify your mobile number: tap \"Send code\" and enter the code we text you.",
      );
      return;
    }
    if (!/^\d{6}$/.test(phoneCode)) {
      setError("Enter the 6-digit code sent to your mobile number.");
      return;
    }

    // KYC photos are only required while the feature is enabled (see config.js)
    if (KYC_PHOTOS_ENABLED && (!idDocument || !selfiePhoto)) {
      setError(
        "Please upload both a valid ID photo and a selfie for KYC verification.",
      );
      return;
    }

    setError("");

    // Design preview (VITE_USE_SAMPLE_DATA=true in .env): skip the backend completely
    if (USE_SAMPLE_DATA) {
      stopLiveCamera();
      setBackendResult(SAMPLE_RESULT);
      setSubmitted(true);
      return;
    }

    if (!onRegister) {
      setError("Registration is not connected to the server yet.");
      return;
    }

    setIsSubmitting(true);
    setIsSlow(false);

    // Free-tier backends can take 30-60s to wake up, and photo uploads are slow too
    const slowTimer = setTimeout(() => setIsSlow(true), 4000);

    // [FRONTEND -> BACKEND] Collect data only; backend computes age and performs KYC matching.
    // Sent as POST /api/auth/register (multipart/form-data) by registerFarmer in apiClient.js
    // Fields: fullName, password, birthYear, sex, contactNumber, address, idDocument, selfiePhoto
    // ASSUMED: contactNumber is accepted at signup. Confirm with backend teammate.
    const formData = new FormData();
    formData.append("fullName", trimmedName);
    formData.append("farmerId", cleanFarmerId);
    formData.append("password", password);
    formData.append("birthYear", String(parsedYear));
    formData.append("sex", sex);
    formData.append("contactNumber", cleanContact);
    formData.append("phoneCode", phoneCode);
    formData.append("address", trimmedAddress);
    if (KYC_PHOTOS_ENABLED) {
      formData.append("idDocument", idDocument);
      formData.append("selfiePhoto", selfiePhoto);
    }

    try {
      // [BACKEND -> FRONTEND] Expected response: { age, farmerId, kycStatus }
      const response = await onRegister({ formData });
      if (response && typeof response === "object") {
        setBackendResult(response);
      }
      stopLiveCamera();
      setSubmitted(true);
    } catch (err) {
      // [BACKEND -> FRONTEND] Show validation/KYC error returned by the backend.
      // A TypeError from fetch means the server could not be reached at all.
      setError(
        err instanceof TypeError
          ? "Cannot reach the server. Please check your connection and try again."
          : err?.message || "Registration failed. Please try again.",
      );
    } finally {
      clearTimeout(slowTimer);
      setIsSlow(false);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-white md:bg-[#f7f8f6] text-[#080808] flex flex-col">
      {/* Desktop Brand Bar */}
      <header className="hidden md:flex mx-auto h-16 w-full max-w-5xl shrink-0 items-center justify-between px-9">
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
      <main className="flex-1 flex md:items-center justify-center px-6 pt-6 pb-8 md:py-4">
        <div className="w-full max-w-md md:max-w-2xl md:rounded-[28px] md:border md:border-[#1b1b1b] md:bg-white md:p-8 md:shadow-sm">
          {/* Mobile Circular Back Button */}
          <div className="mb-5 md:hidden">
            <button
              type="button"
              onClick={handleBackToLogin}
              aria-label="Back to log in"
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

          {!submitted ? (
            <>
              <div>
                <h1 className="text-[26px] sm:text-[28px] font-semibold md:font-bold tracking-[-0.02em] leading-tight text-[#080808]">
                  Create your account
                </h1>
                <p className="mt-1.5 text-sm leading-relaxed text-[#60605d]">
                  Register your farmer details. All fields are required.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {/* Row 1: Full name + Password */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="register-full-name"
                      className="block text-sm font-semibold text-neutral-900 mb-1.5"
                    >
                      Full name
                    </label>
                    <input
                      id="register-full-name"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      placeholder="Enter your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      className="w-full h-11.5 px-4 rounded-xl border border-neutral-200 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36] transition"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="register-farmer-id"
                      className="block text-sm font-semibold text-neutral-900 mb-1.5"
                    >
                      Farmer ID
                    </label>
                    <input
                      id="register-farmer-id"
                      name="farmerId"
                      type="text"
                      autoComplete="username"
                      placeholder="Your registry Farmer ID"
                      value={farmerId}
                      onChange={(e) => setFarmerId(e.target.value.slice(0, 32))}
                      required
                      className="w-full h-11.5 px-4 rounded-xl border border-neutral-200 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36] transition"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="register-password"
                      className="block text-sm font-semibold text-neutral-900 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="register-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        className="w-full h-11.5 pl-4 pr-16 rounded-xl border border-neutral-200 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36] transition"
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
                </div>

                {/* Row 2: Birth year + Backend Age Display + Sex */}
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 md:gap-4">
                  <div>
                    <label
                      htmlFor="register-birth-year"
                      className="block text-sm font-semibold text-neutral-900 mb-1.5"
                    >
                      Birth year
                    </label>
                    <input
                      id="register-birth-year"
                      name="birthYear"
                      type="number"
                      inputMode="numeric"
                      min="1900"
                      max={CURRENT_YEAR}
                      placeholder="YYYY"
                      value={birthYear}
                      onChange={(e) => setBirthYear(e.target.value.slice(0, 4))}
                      required
                      className="w-full h-11.5 px-4 rounded-xl border border-neutral-200 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36] transition"
                    />
                  </div>

                  {/* [BACKEND -> FRONTEND] Age display (read-only; computed by the backend) */}
                  <div>
                    <span className="block text-sm font-semibold text-neutral-900 mb-1.5">
                      Age
                    </span>
                    <div
                      aria-live="polite"
                      className="flex h-11.5 w-full items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-100/80 px-3.5 text-sm text-neutral-600"
                    >
                      <span
                        className={
                          displayAge !== null
                            ? "font-semibold text-neutral-900"
                            : "truncate"
                        }
                      >
                        {displayAge !== null ? `${displayAge} yrs` : "Auto"}
                      </span>
                      <span className="shrink-0 rounded-full border border-neutral-200 bg-white px-2 py-0.5 text-[10px] font-medium text-neutral-500">
                        Backend
                      </span>
                    </div>
                  </div>

                  <div className="col-span-2 md:col-span-1">
                    <label
                      htmlFor="register-sex"
                      className="block text-sm font-semibold text-neutral-900 mb-1.5"
                    >
                      Sex
                    </label>
                    <div className="relative">
                      <select
                        id="register-sex"
                        name="sex"
                        value={sex}
                        onChange={(e) => setSex(e.target.value)}
                        required
                        className={`w-full h-11.5 pl-4 pr-10 rounded-xl border border-neutral-200 bg-neutral-50/70 text-base appearance-none focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36] transition ${
                          sex ? "text-neutral-900" : "text-neutral-500"
                        }`}
                      >
                        <option value="" disabled>
                          Select sex
                        </option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="prefer_not_to_say">
                          Prefer not to say
                        </option>
                      </select>
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-500"
                        aria-hidden="true"
                      >
                        <path d="m6 9 6 6 6-6" />
                      </svg>
                    </div>
                  </div>
                </div>

                {/* Row 3: Contact number (for SMS) + Address */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="register-contact"
                      className="block text-sm font-semibold text-neutral-900 mb-1.5"
                    >
                      Contact number
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="register-contact"
                        name="contactNumber"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="09XX XXX XXXX"
                        value={contactNumber}
                        onChange={(e) => {
                          setContactNumber(e.target.value.slice(0, 13));
                          setCodeError("");
                        }}
                        required
                        className="min-w-0 flex-1 h-11.5 px-4 rounded-xl border border-neutral-200 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36] transition"
                      />
                      <button
                        type="button"
                        onClick={handleSendCode}
                        disabled={isSendingCode || resendIn > 0}
                        className="shrink-0 h-11.5 px-4 rounded-xl border border-[#2E5A36] text-sm font-semibold text-[#2E5A36] hover:bg-[#2E5A36]/5 disabled:opacity-50 disabled:cursor-not-allowed transition"
                      >
                        {isSendingCode
                          ? "Sending…"
                          : resendIn > 0
                            ? `Resend in ${resendIn}s`
                            : codeSentTo
                              ? "Resend code"
                              : "Send code"}
                      </button>
                    </div>

                    {codeSentTo && !codeMatchesNumber && (
                      <p className="mt-1.5 text-xs text-amber-700">
                        You changed the number. Send a new code to verify it.
                      </p>
                    )}
                    {codeError && (
                      <p role="alert" className="mt-1.5 text-xs text-red-600">
                        {codeError}
                      </p>
                    )}
                    {codeMatchesNumber && (
                      <div className="mt-3">
                        <label
                          htmlFor="register-phone-code"
                          className="block text-sm font-semibold text-neutral-900 mb-1.5"
                        >
                          Verification code
                        </label>
                        <input
                          id="register-phone-code"
                          name="phoneCode"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          placeholder="6-digit code"
                          maxLength={6}
                          value={phoneCode}
                          onChange={(e) =>
                            setPhoneCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                          }
                          required
                          className="w-full h-11.5 px-4 rounded-xl border border-neutral-200 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36] transition tracking-widest"
                        />
                        {codeNotice && (
                          <p className="mt-1.5 text-xs text-neutral-600">
                            {codeNotice}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="register-address"
                      className="block text-sm font-semibold text-neutral-900 mb-1.5"
                    >
                      Address
                    </label>
                    <textarea
                      id="register-address"
                      name="address"
                      rows={2}
                      autoComplete="street-address"
                      placeholder="House / street, barangay, municipality, province"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      required
                      className="w-full px-4 py-2.5 md:h-11.5 rounded-xl border border-neutral-200 bg-neutral-50/70 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36] transition resize-none"
                    />
                  </div>
                </div>

                {/* Row 4: KYC Verification (disabled for now: see KYC_PHOTOS_ENABLED in config.js) */}
                {KYC_PHOTOS_ENABLED && (
                  <div className="pt-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-1 mb-2">
                      <h2 className="text-sm font-semibold text-neutral-900">
                        Identity verification (KYC)
                      </h2>
                      <p className="text-xs text-[#60605d]">
                        Verified securely on our server against your ID
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* Valid ID upload */}
                      <label
                        htmlFor="kyc-id-upload"
                        className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-neutral-300 bg-neutral-50/70 px-3.5 py-2.5 hover:border-[#2E5A36] transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {idPreviewUrl ? (
                            <img
                              src={idPreviewUrl}
                              alt="Uploaded ID preview"
                              className="h-10 w-12 shrink-0 rounded-lg object-cover border border-neutral-200"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#eef7ee] text-[#2E5A36] text-xs font-semibold">
                              ID
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-neutral-900">
                              {idDocument ? idDocument.name : "Valid ID photo"}
                            </p>
                            <p className="truncate text-xs text-neutral-500">
                              {idDocument
                                ? "Tap to replace"
                                : "Upload government/co-op ID"}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-[#2E5A36]">
                          {idDocument ? "Change" : "Upload"}
                        </span>
                        <input
                          id="kyc-id-upload"
                          name="idDocument"
                          type="file"
                          accept="image/*"
                          onChange={handleFileSelect(setIdDocument)}
                          className="sr-only"
                        />
                      </label>

                      {/* Live facial verification capture */}
                      <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50/70 px-3.5 py-2.5">
                        {!isCameraOpen ? (
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {selfiePreviewUrl ? (
                                <img
                                  src={selfiePreviewUrl}
                                  alt="Captured selfie preview"
                                  className="h-10 w-10 shrink-0 rounded-full object-cover border border-neutral-200"
                                />
                              ) : (
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#eef7ee] text-[#2E5A36] text-xs font-semibold">
                                  Face
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-neutral-900">
                                  {selfiePhoto
                                    ? "Selfie captured"
                                    : "Live selfie"}
                                </p>
                                <p className="truncate text-xs text-neutral-500">
                                  {selfiePhoto
                                    ? "Ready for KYC verification"
                                    : "Capture live to match ID"}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={startLiveCamera}
                              className="shrink-0 rounded-lg bg-[#eef7ee] px-3 py-1.5 text-xs font-semibold text-[#2E5A36] hover:bg-[#dcefd2] transition cursor-pointer"
                            >
                              {selfiePhoto ? "Retake" : "Open camera"}
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            <video
                              ref={videoRef}
                              autoPlay
                              playsInline
                              muted
                              className="w-full h-44 rounded-lg bg-black object-cover scale-x-[-1]"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={captureSelfie}
                                className="flex-1 h-9 rounded-full bg-[#D9F8D9] hover:bg-[#c5f2c5] text-xs font-semibold text-neutral-900 transition cursor-pointer"
                              >
                                Capture photo
                              </button>
                              <button
                                type="button"
                                onClick={stopLiveCamera}
                                className="px-3.5 h-9 rounded-full border border-neutral-300 bg-white hover:bg-neutral-100 text-xs font-medium text-neutral-700 transition cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}

                        {cameraError && (
                          <p
                            role="alert"
                            className="mt-1.5 text-xs text-red-600"
                          >
                            {cameraError}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* [BACKEND -> FRONTEND] Error from backend, or a "server waking up" note.
                    The line is always rendered so the form doesn't jump when a message appears. */}
                <p
                  role={error ? "alert" : "status"}
                  className={`min-h-4 text-xs ${
                    error ? "font-medium text-red-600" : "text-neutral-500"
                  }`}
                >
                  {error ||
                    (isSlow
                      ? "Uploading... the server may be waking up, this can take up to a minute."
                      : "")}
                </p>

                {/* Submit + Login link */}
                <div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-12 rounded-full bg-[#D9F8D9] hover:bg-[#c5f2c5] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed text-neutral-900 text-sm font-semibold transition cursor-pointer"
                  >
                    {isSubmitting ? "Submitting..." : "Register"}
                  </button>
                </div>
              </form>

              <p className="mt-4 text-center text-sm text-[#60605d]">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={handleBackToLogin}
                  className="font-semibold text-black underline underline-offset-2 hover:text-neutral-700 cursor-pointer"
                >
                  Log in
                </button>
              </p>
            </>
          ) : (
            <div className="py-2">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#D9F8D9] text-lg font-bold text-[#2E5A36]">
                &#10003;
              </div>

              <h1 className="text-[26px] sm:text-[28px] font-semibold md:font-bold tracking-[-0.02em] leading-tight text-[#080808]">
                Registration submitted
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#60605d]">
                Thanks,{" "}
                <span className="font-semibold text-black">{fullName}</span>.
                Your identity check is processed automatically. Membership is
                reviewed separately by the cooperative.
              </p>

              {USE_SAMPLE_DATA && (
                <p className="mt-3 rounded-full bg-[#f4f4f2] px-3 py-1 text-center text-[11px] text-neutral-500">
                  Sample data (backend not connected)
                </p>
              )}

              {/* [BACKEND -> FRONTEND] Returned summary: Farmer ID, computed age, KYC status */}
              <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-neutral-200 bg-neutral-50/80 p-4 text-sm">
                <div>
                  <p className="text-xs text-neutral-500">Farmer ID</p>
                  <p className="font-semibold text-neutral-900">
                    {backendResult?.farmerId || "Pending server"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">KYC Status</p>
                  <p className="font-semibold text-[#2E5A36]">
                    {backendResult?.kycStatus || "Under review"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">Birth year</p>
                  <p className="font-semibold text-neutral-900">{birthYear}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">Computed Age</p>
                  <p className="font-semibold text-neutral-900">
                    {displayAge !== null
                      ? `${displayAge} years old`
                      : "Pending server"}
                  </p>
                </div>
              </div>

              <p className="mt-3 text-xs text-[#60605d]">
                Keep your Farmer ID. You will use it to log in.
              </p>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={handleBackToLogin}
                  className="w-full h-12 rounded-full bg-[#D9F8D9] hover:bg-[#c5f2c5] active:scale-[0.99] text-neutral-900 text-sm font-semibold transition cursor-pointer"
                >
                  Back to log in
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
