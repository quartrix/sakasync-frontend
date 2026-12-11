import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import StatusLine from "../../components/StatusLine";
import PhotoFrame from "../../components/PhotoFrame";
import FloatingField from "../../components/FloatingField";
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from "../../components/PageStates";

const SAMPLE_CATEGORIES = [
  { id: "c1", name: "Tractor" },
  { id: "c2", name: "Harvester" },
  { id: "c3", name: "Water pump" },
];

const SAMPLE_RECORD = {
  id: "e1",
  recordId: "EQ-001",
  name: "New Holland tractor",
  categoryId: "c1",
  memberRate: 2500,
  nonMemberRate: 3000,
  quantity: 5,
  isAvailable: true,
  maintenanceStatus: "operational",
  lastServiced: "2026-12-01",
  nextServiceDue: "2026-12-30",
  adminNote: "Routine inspection completed.",
  description: "",
  imageUrl: "",
};

const EMPTY_FORM = {
  name: "",
  categoryId: "",
  memberRate: "",
  nonMemberRate: "",
  quantity: "1",
  isAvailable: true,
  maintenanceStatus: "operational",
  lastServiced: "",
  nextServiceDue: "",
  adminNote: "",
  description: "",
};

// Turns a backend record into text-friendly form values
const toForm = (record) => ({
  name: record.name ?? "",
  categoryId: record.categoryId ?? "",
  memberRate: record.memberRate != null ? String(record.memberRate) : "",
  nonMemberRate:
    record.nonMemberRate != null ? String(record.nonMemberRate) : "",
  quantity: record.quantity != null ? String(record.quantity) : "1",
  isAvailable: record.isAvailable !== false,
  maintenanceStatus: record.maintenanceStatus || "operational",
  lastServiced: record.lastServiced || "",
  nextServiceDue: record.nextServiceDue || "",
  adminNote: record.adminNote ?? "",
  description: record.description ?? "",
});

const CARD = "rounded-2xl border border-neutral-200 bg-white";
const INPUT =
  "h-12 w-full rounded-lg border border-neutral-300 bg-transparent px-4 text-base text-neutral-900 placeholder:text-neutral-500 disabled:bg-[#f4f4f2] disabled:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20";

// A TypeError from fetch means the server could not be reached at all
const friendlyError = (err, fallback) =>
  err instanceof TypeError
    ? "Cannot reach the server. Please check your connection and try again."
    : err?.message || fallback;

export default function EquipmentFormPage({
  onLoadOptions,
  onLoadRecord,
  onCreate,
  onUpdate,
}) {
  const navigate = useNavigate();
  const { equipmentId } = useParams();
  const isEdit = Boolean(equipmentId);

  const [categories, setCategories] = useState(
    USE_SAMPLE_DATA ? SAMPLE_CATEGORIES : [],
  );
  const [recordId, setRecordId] = useState(
    USE_SAMPLE_DATA && isEdit ? SAMPLE_RECORD.recordId : "",
  );
  const [form, setForm] = useState(
    USE_SAMPLE_DATA && isEdit ? toForm(SAMPLE_RECORD) : EMPTY_FORM,
  );
  const [savedImageUrl, setSavedImageUrl] = useState("");
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");

  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadOptions || onLoadRecord) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [formError, setFormError] = useState("");
  // Set when a new record was saved but its photo was not: saving again must update it
  const [createdId, setCreatedId] = useState("");

  const goToList = () => navigate("/admin/equipment");

  useEffect(() => {
    if (USE_SAMPLE_DATA || (!onLoadOptions && !onLoadRecord)) return;

    let cancelled = false;

    const load = async () => {
      try {
        setIsLoading(true);
        setError("");
        setNotFound(false);

        const [options, record] = await Promise.all([
          onLoadOptions ? onLoadOptions() : { categories: [] },
          isEdit && onLoadRecord ? onLoadRecord(equipmentId) : null,
        ]);

        if (cancelled) return;

        setCategories(options?.categories || []);

        if (isEdit) {
          const data = record?.equipment || record;
          if (data && data.id) {
            setForm(toForm(data));
            setRecordId(data.recordId || "");
            setSavedImageUrl(data.imageUrl || "");
          } else {
            setNotFound(true);
          }
        }
      } catch (err) {
        if (!cancelled) setError(err?.message || "Failed to load this page.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [onLoadOptions, onLoadRecord, equipmentId, isEdit, reloadKey]);

  useEffect(() => {
    if (!photo) {
      setPhotoPreview("");
      return;
    }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (formError) setFormError("");
  };

  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Please choose an image file (JPG, PNG, or WebP).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFormError("That image is too large. Please choose one under 10 MB.");
      return;
    }
    setFormError("");
    setPhoto(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    // Display checks only; the backend validates everything again
    const name = form.name.trim();
    const member = Number(form.memberRate);
    const nonMember = Number(form.nonMemberRate);
    const quantity = Number(form.quantity);

    if (!name) return setFormError("Please enter the equipment name.");
    if (!form.categoryId) return setFormError("Please choose a category.");
    if (form.memberRate === "" || Number.isNaN(member) || member < 0)
      return setFormError("Enter a valid member rate.");
    if (form.nonMemberRate === "" || Number.isNaN(nonMember) || nonMember < 0)
      return setFormError("Enter a valid non-member rate.");
    if (!Number.isInteger(quantity) || quantity < 1)
      return setFormError("Units must be a whole number of at least 1.");

    setFormError("");

    if (USE_SAMPLE_DATA) {
      goToList();
      return;
    }

    const save = isEdit || createdId ? onUpdate : onCreate;
    if (!save) {
      setFormError("Saving is not connected to the server yet.");
      return;
    }

    const formData = new FormData();
    formData.append("name", name);
    formData.append("categoryId", form.categoryId);
    formData.append("memberRate", String(member));
    formData.append("nonMemberRate", String(nonMember));
    formData.append("quantity", String(quantity));
    formData.append("isAvailable", String(form.isAvailable));
    formData.append("maintenanceStatus", form.maintenanceStatus);
    formData.append("lastServiced", form.lastServiced);
    formData.append("nextServiceDue", form.nextServiceDue);
    formData.append("adminNote", form.adminNote.trim());
    formData.append("description", form.description.trim());
    if (photo) formData.append("photo", photo);

    setIsSubmitting(true);
    setIsSlow(false);

    // Free-tier backends can take 30-60s to wake up, and photo uploads are slow too
    const slowTimer = setTimeout(() => setIsSlow(true), 4000);

    try {
      await save({ equipmentId: equipmentId || createdId, formData });
      goToList();
    } catch (err) {
      if (err?.createdId) setCreatedId(err.createdId);
      setFormError(
        friendlyError(err, "Could not save the equipment. Please try again."),
      );
    } finally {
      clearTimeout(slowTimer);
      setIsSlow(false);
      setIsSubmitting(false);
    }
  };

  const imageToShow = photoPreview || savedImageUrl;
  const inMaintenance = form.maintenanceStatus === "maintenance";

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8">
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[#080808]">
        {isEdit ? "Edit equipment" : "Add equipment"}
      </h1>
      <p className="mt-1 text-xs text-neutral-600">
        {isEdit
          ? "Update the equipment record and keep rental details accurate."
          : "Create a rental record with clear rates and service details."}
      </p>

      <div className="mt-6 flex items-center justify-between gap-4">
        <Link
          to="/admin/equipment"
          className="text-xs font-medium text-neutral-900 hover:underline underline-offset-2"
        >
          &larr; Equipment
        </Link>
        <p className="text-[11px] text-neutral-500">
          {isEdit ? recordId : "Draft record"}
        </p>
      </div>

      <SampleBanner
        message="Sample data (nothing will be saved)"
        className="mt-4"
      />

      {isLoading && <LoadingState message="Loading..." />}

      {!isLoading && error && (
        <ErrorState
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
          onBack={goToList}
          backLabel="Back to equipment"
        />
      )}

      {!isLoading && !error && notFound && (
        <EmptyState
          title="Equipment not found"
          text="This record may have been removed."
          actionLabel="Back to equipment"
          onAction={goToList}
        />
      )}

      {!isLoading && !error && !notFound && (
        <form onSubmit={handleSubmit} noValidate className="mt-5">
          <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
            <section className={`${CARD} p-6`}>
              <h2 className="text-base font-semibold text-neutral-900">
                Equipment details
              </h2>

              <div className="mt-5 space-y-4">
                <FloatingField label="Equipment name" htmlFor="eq-name">
                  <input
                    id="eq-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => setField("name", e.target.value)}
                    placeholder="Enter equipment name"
                    className={INPUT}
                  />
                </FloatingField>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FloatingField label="Category" htmlFor="eq-category">
                    <select
                      id="eq-category"
                      value={form.categoryId}
                      onChange={(e) => setField("categoryId", e.target.value)}
                      className={`${INPUT} cursor-pointer ${
                        form.categoryId ? "" : "text-neutral-500"
                      }`}
                    >
                      <option value="">Select category</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                  </FloatingField>

                  <FloatingField label="Record ID" htmlFor="eq-record-id">
                    <input
                      id="eq-record-id"
                      type="text"
                      value={isEdit ? recordId : "Auto-generated"}
                      disabled
                      className={INPUT}
                    />
                  </FloatingField>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FloatingField
                    label="Member rate / day"
                    htmlFor="eq-member-rate"
                  >
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base text-neutral-900">
                      &#8369;
                    </span>
                    <input
                      id="eq-member-rate"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={form.memberRate}
                      onChange={(e) => setField("memberRate", e.target.value)}
                      placeholder="0.00"
                      className={`${INPUT} pl-9`}
                    />
                  </FloatingField>

                  <FloatingField
                    label="Non-member rate / day"
                    htmlFor="eq-nonmember-rate"
                  >
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base text-neutral-900">
                      &#8369;
                    </span>
                    <input
                      id="eq-nonmember-rate"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={form.nonMemberRate}
                      onChange={(e) =>
                        setField("nonMemberRate", e.target.value)
                      }
                      placeholder="0.00"
                      className={`${INPUT} pl-9`}
                    />
                  </FloatingField>
                </div>

                <FloatingField label="Units owned" htmlFor="eq-quantity">
                  <input
                    id="eq-quantity"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    value={form.quantity}
                    onChange={(e) => setField("quantity", e.target.value)}
                    placeholder="1"
                    className={INPUT}
                  />
                </FloatingField>

                <FloatingField
                  label="Description (shown to farmers)"
                  htmlFor="eq-description"
                >
                  <textarea
                    id="eq-description"
                    rows={3}
                    value={form.description}
                    onChange={(e) => setField("description", e.target.value)}
                    placeholder="What the equipment is used for"
                    className="w-full resize-none rounded-lg border border-neutral-300 bg-transparent px-4 py-3 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20"
                  />
                </FloatingField>

                <div>
                  <p className="mb-2 text-sm font-semibold text-neutral-900">
                    Photo
                  </p>
                  <div className="flex items-center gap-4">
                    <PhotoFrame
                      src={imageToShow}
                      alt="Equipment photo"
                      className="h-16 w-24 shrink-0 rounded-lg"
                    />
                    <label className="cursor-pointer rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-900 hover:bg-[#f4f4f2] transition">
                      {imageToShow ? "Change photo" : "Upload photo"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhoto}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold text-neutral-900">
                    Rental availability
                  </p>
                  <div
                    className="flex gap-3"
                    role="radiogroup"
                    aria-label="Rental availability"
                  >
                    {[
                      { value: true, label: "Available" },
                      { value: false, label: "Unavailable" },
                    ].map((option) => {
                      const isSelected = form.isAvailable === option.value;
                      return (
                        <button
                          key={option.label}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => setField("isAvailable", option.value)}
                          className={`rounded-lg border px-4 py-2.5 text-xs font-semibold transition cursor-pointer ${
                            isSelected
                              ? "border-neutral-300 bg-[#eef0ec] text-neutral-900"
                              : "border-neutral-200 bg-white text-neutral-700 hover:bg-[#f4f4f2]"
                          }`}
                        >
                          {option.label}
                          {isSelected && " \u2713"}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            <section className={`${CARD} p-6`}>
              <h2 className="text-base font-semibold text-neutral-900">
                Maintenance &amp; notes
              </h2>

              <div className="mt-5 space-y-4">
                <FloatingField
                  label="Maintenance status"
                  htmlFor="eq-maintenance"
                >
                  <select
                    id="eq-maintenance"
                    value={form.maintenanceStatus}
                    onChange={(e) =>
                      setField("maintenanceStatus", e.target.value)
                    }
                    className={`${INPUT} cursor-pointer`}
                  >
                    <option value="operational">Operational</option>
                    <option value="maintenance">Under maintenance</option>
                  </select>
                </FloatingField>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FloatingField
                    label="Last serviced"
                    htmlFor="eq-last-serviced"
                  >
                    <input
                      id="eq-last-serviced"
                      type="date"
                      value={form.lastServiced}
                      onChange={(e) => setField("lastServiced", e.target.value)}
                      className={INPUT}
                    />
                  </FloatingField>

                  <FloatingField
                    label="Next service due"
                    htmlFor="eq-next-service"
                  >
                    <input
                      id="eq-next-service"
                      type="date"
                      value={form.nextServiceDue}
                      onChange={(e) =>
                        setField("nextServiceDue", e.target.value)
                      }
                      className={INPUT}
                    />
                  </FloatingField>
                </div>

                <FloatingField label="Admin note" htmlFor="eq-admin-note">
                  <textarea
                    id="eq-admin-note"
                    rows={3}
                    value={form.adminNote}
                    onChange={(e) => setField("adminNote", e.target.value)}
                    placeholder="Add equipment condition or notes..."
                    className="w-full resize-none rounded-lg border border-neutral-300 bg-transparent px-4 py-3 text-base text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20"
                  />
                </FloatingField>

                <p
                  className={`text-xs ${inMaintenance ? "font-medium text-amber-700" : "text-neutral-600"}`}
                >
                  Equipment in maintenance cannot be reserved.
                </p>
              </div>
            </section>
          </div>

          <section className={`${CARD} mt-6 p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-neutral-700">
                {isEdit
                  ? `Editing equipment record ${recordId}`
                  : "New rental inventory record"}
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={goToList}
                  disabled={isSubmitting}
                  className="rounded-lg border border-neutral-300 bg-white px-5 py-2.5 text-xs font-semibold text-neutral-900 hover:bg-[#f4f4f2] disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  {isSubmitting
                    ? "Saving..."
                    : isEdit
                      ? "Save changes"
                      : "Add equipment"}
                </button>
              </div>
            </div>

            <StatusLine
              className="mt-3"
              error={formError}
              note={
                isSlow
                  ? "Uploading... the server may be waking up, this can take up to a minute."
                  : ""
              }
            />

            <p className="mt-2 text-[11px] text-neutral-500">
              {isEdit
                ? "Changes are saved to the equipment record and audit log."
                : "New equipment will appear in the rental inventory. This action is recorded in the audit log."}
            </p>
          </section>
        </form>
      )}
    </div>
  );
}
