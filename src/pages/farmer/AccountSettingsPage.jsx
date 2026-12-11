import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import useGoBack from "../../hooks/useGoBack";
import TopBar from "../../components/TopBar";
import BackButton from "../../components/BackButton";
import SampleBanner from "../../components/SampleBanner";
import MessageBanner from "../../components/MessageBanner";

const CURRENT_YEAR = new Date().getFullYear();

// Sample account shown ONLY when VITE_USE_SAMPLE_DATA=true
const SAMPLE_ACCOUNT = {
  fullName: "Juan Dela Cruz",
  farmerId: "123-12674",
  address: "Dayangdang, Naga City",
  contactNumber: "09123459868",
  age: 27,
  birthYear: "1999",
};

const INPUT_CLASS =
  "w-full h-11 px-3.5 rounded-xl border border-neutral-300 bg-neutral-50/70 text-base text-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20 focus:border-[#2E5A36]";

// One account row: shows the value with an Edit link, or the edit form
function FieldRow({
  id,
  label,
  value,
  isLoading,
  canEdit,
  isEditing,
  onEdit,
  draftValue,
  onDraftChange,
  onSubmit,
  onCancel,
  isSaving,
  inputProps = {},
  maxChars,
  submitLabel = "Save",
  children,
}) {
  if (!isEditing) {
    return (
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[15px] font-medium text-neutral-900">{label}</p>
          <p className="mt-0.5 text-sm text-neutral-500 break-words">
            {isLoading ? "Loading..." : value || "Not provided"}
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="shrink-0 text-sm font-medium text-neutral-900 underline underline-offset-2 hover:text-neutral-600 cursor-pointer"
          >
            Edit
          </button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="py-4 space-y-3">
      <label
        htmlFor={id}
        className="block text-sm font-semibold text-neutral-900"
      >
        {label}
      </label>
      <input
        id={id}
        value={draftValue}
        onChange={(e) =>
          onDraftChange(
            maxChars ? e.target.value.slice(0, maxChars) : e.target.value,
          )
        }
        className={INPUT_CLASS}
        {...inputProps}
      />
      {children}
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-full bg-[#D9F8D9] hover:bg-[#c5f2c5] px-5 py-2 text-xs font-semibold text-neutral-900 transition cursor-pointer"
        >
          {isSaving ? "Saving..." : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-neutral-300 px-4 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 transition cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function AccountSettingsPage({
  // [FRONTEND -> BACKEND] Async callback from apiClient.js (getFarmerProfile) to load account details
  onLoadAccount,
  // [FRONTEND -> BACKEND] Async callback from apiClient.js (updateFarmerAccount) to save edited field
  onUpdateAccount,
  // [FRONTEND -> BACKEND] Texts a code to a new contact number (requestMyPhoneCode from apiClient.js)
  onRequestPhoneCode,
  initialAccount = null,
}) {
  const navigate = useNavigate();

  // [BACKEND -> FRONTEND] Account fields returned by auth-service / api-gateway
  const [account, setAccount] = useState(
    initialAccount || (USE_SAMPLE_DATA ? SAMPLE_ACCOUNT : {}),
  );

  // Which row is being edited ("address" | "contactNumber" | "birthYear" | null)
  const [editingField, setEditingField] = useState(null);
  const [draftValue, setDraftValue] = useState("");
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadAccount) && !USE_SAMPLE_DATA,
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const isSampleData = USE_SAMPLE_DATA && !initialAccount;

  // A new contact number must be verified with the SMS code sent to it
  const [phoneCode, setPhoneCode] = useState("");
  const [codeSentTo, setCodeSentTo] = useState("");
  const [codeNotice, setCodeNotice] = useState("");
  const cleanNumber = (v) => String(v || "").replace(/[\s-]+/g, "");
  const draftNumber = cleanNumber(draftValue);
  const numberChanged =
    editingField === "contactNumber" &&
    draftNumber !== cleanNumber(account?.contactNumber);
  const codeReady = numberChanged && codeSentTo === draftNumber;
  const resetPhoneCode = () => {
    setPhoneCode("");
    setCodeSentTo("");
    setCodeNotice("");
  };

  const goBack = useGoBack("/farmer/profile");

  useEffect(() => {
    if (!onLoadAccount || USE_SAMPLE_DATA) return;

    let cancelled = false;
    setIsLoading(true);
    setError("");
    setLoadFailed(false);

    // [FRONTEND <-> BACKEND] Fetch farmer account details from GET /api/farmer/profile
    onLoadAccount()
      .then((data) => {
        if (!cancelled && data) {
          // [BACKEND -> FRONTEND] Populate fields including backend-computed `age`
          setAccount(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadFailed(true);
          setError(err?.message || "Failed to load account settings.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [onLoadAccount]);

  // Editing is blocked while loading or when the real account could not be loaded
  const canEdit = !isLoading && !loadFailed;

  const startEditing = (field) => {
    const current = account?.[field];
    setError("");
    setSuccessMessage("");
    setEditingField(field);
    setDraftValue(current ? String(current) : "");
    resetPhoneCode();
  };

  const cancelEditing = () => {
    setEditingField(null);
    setDraftValue("");
    setError("");
    resetPhoneCode();
  };

  // Step 1 of changing the number: text a code to the new number
  const sendPhoneCode = async () => {
    if (!/^09\d{9}$/.test(draftNumber)) {
      setError("Enter a valid mobile number, like 09XX XXX XXXX.");
      return;
    }
    setError("");
    setIsSaving(true);
    try {
      if (onRequestPhoneCode && !isSampleData) {
        const r = await onRequestPhoneCode(draftNumber);
        setCodeNotice(
          `We sent a 6-digit code to ${draftNumber}. It expires in ${r?.ttl_minutes || 10} minutes.`,
        );
      } else {
        setCodeNotice("Preview mode: enter any 6 digits.");
      }
      setCodeSentTo(draftNumber);
      setPhoneCode("");
    } catch (err) {
      setError(err?.message || "Could not send the code. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveField = async (e) => {
    e.preventDefault();
    if (!editingField) return;

    const trimmed = draftValue.trim();
    if (!trimmed) {
      setError("This field cannot be empty.");
      return;
    }

    if (editingField === "birthYear") {
      const parsedYear = Number(trimmed);
      if (
        !Number.isInteger(parsedYear) ||
        parsedYear < 1900 ||
        parsedYear > CURRENT_YEAR
      ) {
        setError(`Enter a valid 4-digit year (1900–${CURRENT_YEAR}).`);
        return;
      }
    }

    // Changing the number: first send a code to it, then save with that code
    if (numberChanged && !codeReady) {
      await sendPhoneCode();
      return;
    }
    if (numberChanged && !/^\d{6}$/.test(phoneCode)) {
      setError("Enter the 6-digit code sent to your new number.");
      return;
    }

    const payload = {
      [editingField]: editingField === "birthYear" ? Number(trimmed) : trimmed,
    };
    // sent to the server only; never stored on the screen
    const request = numberChanged ? { ...payload, phoneCode } : payload;

    setError("");
    setIsSaving(true);

    try {
      if (onUpdateAccount && !isSampleData) {
        // [FRONTEND <-> BACKEND] Sends only the edited field to PATCH /api/farmer/profile.
        // Expected backend JSON: updated account object (including recomputed `age` if birthYear changed).
        const updated = await onUpdateAccount(request);
        if (updated && typeof updated === "object") {
          setAccount((prev) => ({ ...prev, ...updated }));
        } else {
          setAccount((prev) => ({ ...prev, ...payload }));
        }
      } else {
        // Sample mode: update the screen only, nothing is sent to the backend
        setAccount((prev) => ({ ...prev, ...payload }));
      }

      setEditingField(null);
      setDraftValue("");
      resetPhoneCode();
      setSuccessMessage(
        numberChanged ? "Contact number verified and updated." : "Account updated.",
      );
    } catch (err) {
      // [BACKEND -> FRONTEND] Show validation or server error from backend
      setError(err?.message || "Failed to update account.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleBack = goBack;

  // Props shared by all three editable rows
  const rowProps = (field) => ({
    isLoading,
    canEdit,
    isEditing: editingField === field,
    onEdit: () => startEditing(field),
    draftValue,
    onDraftChange: setDraftValue,
    onSubmit: handleSaveField,
    onCancel: cancelEditing,
    isSaving,
  });

  return (
    <div className="min-h-dvh bg-white md:bg-[#f7f8f6] text-[#080808] flex flex-col">
      <TopBar
        onBrandClick={() => navigate("/farmer/equipment")}
        actionLabel="Back to profile"
        onAction={handleBack}
      />

      {/* Main Content */}
      <main className="flex-1 flex md:items-start justify-center px-5 pt-5 pb-10 md:py-8">
        <div className="w-full max-w-md md:max-w-2xl md:rounded-[28px] md:border md:border-[#1b1b1b] md:bg-white md:p-8 md:shadow-sm">
          {/* Mobile Circular Back Button */}
          <div className="mb-5 md:hidden">
            <BackButton onClick={handleBack} label="Back to profile" />
          </div>

          <h1 className="text-[26px] sm:text-[28px] font-bold tracking-[-0.02em] text-[#080808] mb-5">
            Account settings
          </h1>

          {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
          <SampleBanner />

          <MessageBanner type="error">{error}</MessageBanner>
          {!error && (
            <MessageBanner type="success">{successMessage}</MessageBanner>
          )}

          {/* [BACKEND -> FRONTEND] Read-only Verified Identity Rows */}
          <div className="space-y-4 pb-5 border-b border-neutral-200">
            <div>
              <p className="text-[15px] font-medium text-neutral-900">
                Legal name
              </p>
              <p className="mt-0.5 text-sm text-neutral-500">
                {isLoading ? "Loading..." : account?.fullName || "Not provided"}
              </p>
            </div>

            <div>
              <p className="text-[15px] font-medium text-neutral-900">
                Farmer ID
              </p>
              <p className="mt-0.5 text-sm text-neutral-500">
                {isLoading ? "Loading..." : account?.farmerId || "Pending"}
              </p>
            </div>
          </div>

          {/* Editable Account Rows */}
          <div className="divide-y divide-neutral-100">
            <FieldRow
              id="edit-address"
              label="Address"
              value={account?.address}
              inputProps={{
                type: "text",
                placeholder: "House / street, barangay, municipality, province",
              }}
              {...rowProps("address")}
            />

            <FieldRow
              id="edit-contact"
              label="Contact number"
              value={account?.contactNumber}
              inputProps={{
                type: "tel",
                inputMode: "tel",
                placeholder: "09XX XXX XXXX",
              }}
              {...rowProps("contactNumber")}
              submitLabel={
                numberChanged && !codeReady ? "Send code" : "Save"
              }
            >
              {numberChanged && !codeReady && (
                <p className="text-xs text-neutral-600">
                  We will text a code to the new number to confirm it is yours.
                </p>
              )}
              {codeReady && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-contact-code"
                    className="block text-sm font-semibold text-neutral-900"
                  >
                    Verification code
                  </label>
                  <input
                    id="edit-contact-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="6-digit code"
                    maxLength={6}
                    value={phoneCode}
                    onChange={(e) =>
                      setPhoneCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    className={`${INPUT_CLASS} tracking-widest`}
                  />
                  {codeNotice && (
                    <p className="text-xs text-neutral-600">{codeNotice}</p>
                  )}
                  <button
                    type="button"
                    onClick={sendPhoneCode}
                    disabled={isSaving}
                    className="text-xs font-medium text-neutral-900 underline underline-offset-2 hover:text-neutral-600 cursor-pointer disabled:opacity-50"
                  >
                    Resend code
                  </button>
                </div>
              )}
            </FieldRow>

            {/* [BACKEND -> FRONTEND] Age (read-only; auto-computed by backend from birthYear) */}
            <div className="py-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-[15px] font-medium text-neutral-900">Age</p>
                <p className="mt-0.5 text-sm text-neutral-500">
                  {isLoading
                    ? "Loading..."
                    : account?.age !== null && account?.age !== undefined
                      ? `${account.age} years old`
                      : "Not provided"}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-neutral-200 bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium text-neutral-500">
                Auto
              </span>
            </div>

            <FieldRow
              id="edit-birth-year"
              label="Birth year"
              value={account?.birthYear}
              maxChars={4}
              inputProps={{
                type: "number",
                inputMode: "numeric",
                min: "1900",
                max: CURRENT_YEAR,
                placeholder: "YYYY",
              }}
              {...rowProps("birthYear")}
            />
          </div>

          {/* Reset Password Row */}
          <div className="border-t border-neutral-200 pt-4 flex items-center justify-between">
            <span className="text-[15px] font-medium text-neutral-900">
              Reset password
            </span>
            <button
              type="button"
              onClick={() => navigate("/reset-password?role=farmer")}
              className="text-sm font-medium text-neutral-900 underline underline-offset-2 hover:text-neutral-600 cursor-pointer"
            >
              Edit
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
