import { useCallback, useEffect, useState } from "react";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import MessageBanner from "../../components/MessageBanner";
import { LoadingState, ErrorState } from "../../components/PageStates";

const CARD = "rounded-2xl border border-neutral-200 bg-white";
const FIELD =
  "w-full rounded-lg border border-neutral-300 bg-transparent px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20";

// Sample data shown ONLY when VITE_USE_SAMPLE_DATA=true. Fake preview text.
const SAMPLE_ANNOUNCEMENTS = [
  {
    id: "s1",
    title: "General assembly",
    message: "General assembly on Saturday, 9 AM, at the barangay hall.",
    smsText: "SakaSync: General assembly: General assembly on Saturday, 9 AM, at the barangay hall.",
    audience: "members",
    recipientCount: 42,
    smsCount: 39,
    createdAt: "2026-12-10T08:30:00",
  },
];

const AUDIENCES = [
  {
    key: "members",
    label: "Cooperative members",
    text: "Members of your cooperative",
  },
  {
    key: "area",
    label: "Members and non-members",
    text: "Also verified non-member farmers in your LGU",
  },
];

// Mirrors the server: printable text only, one SMS (160 characters, "SakaSync: " included).
const SMS_MAX = 150;
const clip = (s, max) => {
  const t = String(s ?? "")
    .replace(/[^\x20-\x7e -ɏ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > max ? `${t.slice(0, max - 3)}...` : t;
};
const smsPreview = (form) =>
  `SakaSync: ${clip(form.smsMessage.trim() || `${form.title}: ${form.message}`, SMS_MAX)}`;

const EMPTY_FORM = {
  title: "",
  message: "",
  audience: "members",
  sendSms: false,
  smsMessage: "",
};

const formatWhen = (iso) =>
  new Date(iso).toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export default function AnnouncementsPage({
  // [FRONTEND -> BACKEND] Callbacks from apiClient.js
  onLoadAnnouncements,
  onSend,
}) {
  const [items, setItems] = useState(
    USE_SAMPLE_DATA ? SAMPLE_ANNOUNCEMENTS : [],
  );
  const [loading, setLoading] = useState(!USE_SAMPLE_DATA);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState({ type: "", text: "" });

  // Fetches the list; state is only set once the request settles.
  const fetchList = useCallback(
    (isCancelled = () => false) =>
      onLoadAnnouncements()
        .then((data) => {
          if (isCancelled()) return;
          setItems(data.announcements || []);
          setLoadError("");
        })
        .catch((err) => {
          if (!isCancelled())
            setLoadError(err.message || "Could not load announcements.");
        })
        .finally(() => {
          if (!isCancelled()) setLoading(false);
        }),
    [onLoadAnnouncements],
  );

  // Retry / refresh after sending (event handlers, not the effect)
  const load = () => {
    if (USE_SAMPLE_DATA || !onLoadAnnouncements) return;
    setLoading(true);
    fetchList();
  };

  useEffect(() => {
    if (USE_SAMPLE_DATA || !onLoadAnnouncements) return;
    let cancelled = false;
    fetchList(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [fetchList, onLoadAnnouncements]);

  const update = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (result.text) setResult({ type: "", text: "" });
  };

  const canSend =
    form.title.trim() && form.message.trim() && !sending && !USE_SAMPLE_DATA;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSend) return;
    const audience = AUDIENCES.find((a) => a.key === form.audience);
    const confirmText = form.sendSms
      ? `Send this announcement to ${audience.label.toLowerCase()}, including an SMS to each registered mobile number?`
      : `Send this announcement to ${audience.label.toLowerCase()}?`;
    if (!window.confirm(confirmText)) return;

    setSending(true);
    setResult({ type: "", text: "" });
    try {
      const r = await onSend({
        title: form.title.trim(),
        message: form.message.trim(),
        audience: form.audience,
        sendSms: form.sendSms,
        smsMessage: form.smsMessage,
      });
      setResult({
        type: "success",
        text: `Sent to ${r.recipientCount} farmer${r.recipientCount === 1 ? "" : "s"}${
          form.sendSms ? `, ${r.smsCount} by SMS` : ""
        }.`,
      });
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      setResult({
        type: "error",
        text: err.message || "The announcement could not be sent.",
      });
    } finally {
      setSending(false);
    }
  };

  const preview = smsPreview(form);

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-6 md:px-8 md:py-8">
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-[#080808]">
        Announcements
      </h1>
      <p className="mt-1 text-xs text-neutral-600">
        Send cooperative news to farmers&apos; dashboards and, when needed, to
        their phones by SMS.
      </p>

      <SampleBanner className="mt-4" />

      {/* Compose */}
      <form
        onSubmit={handleSubmit}
        className={`${CARD} mt-5 p-6`}
        aria-label="New announcement"
      >
        <h2 className="text-base font-semibold text-neutral-900">
          New announcement
        </h2>

        <MessageBanner type={result.type || "info"} className="mt-4">
          {result.text}
        </MessageBanner>

        <label
          htmlFor="ann-title"
          className="mt-4 block text-xs font-medium text-neutral-700"
        >
          Title
        </label>
        <input
          id="ann-title"
          type="text"
          maxLength={120}
          value={form.title}
          onChange={(e) => update("title", e.target.value)}
          placeholder="e.g. General assembly"
          className={`${FIELD} mt-1.5`}
        />

        <label
          htmlFor="ann-message"
          className="mt-4 block text-xs font-medium text-neutral-700"
        >
          Message
        </label>
        <textarea
          id="ann-message"
          rows={4}
          maxLength={2000}
          value={form.message}
          onChange={(e) => update("message", e.target.value)}
          placeholder="What do farmers need to know?"
          className={`${FIELD} mt-1.5 resize-none`}
        />
        <p className="mt-1 text-right text-[11px] text-neutral-500 tabular-nums">
          {form.message.length}/2000
        </p>

        <fieldset className="mt-3">
          <legend className="text-xs font-medium text-neutral-700">
            Send to
          </legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {AUDIENCES.map((a) => (
              <label
                key={a.key}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 ${
                  form.audience === a.key
                    ? "border-[#286c34] bg-[#f3faf3]"
                    : "border-neutral-300"
                }`}
              >
                <input
                  type="radio"
                  name="ann-audience"
                  value={a.key}
                  checked={form.audience === a.key}
                  onChange={() => update("audience", a.key)}
                  className="mt-0.5 accent-[#286c34]"
                />
                <span>
                  <span className="block text-sm font-semibold text-neutral-900">
                    {a.label}
                  </span>
                  <span className="block text-[11px] text-neutral-600">
                    {a.text}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="mt-5 flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={form.sendSms}
            onChange={(e) => update("sendSms", e.target.checked)}
            className="h-4 w-4 accent-[#286c34]"
          />
          <span className="text-sm text-neutral-900">
            Also send by SMS to registered mobile numbers
          </span>
        </label>

        {form.sendSms && (
          <div className="mt-3 rounded-xl bg-[#f7f8f6] p-4">
            <label
              htmlFor="ann-sms"
              className="block text-xs font-medium text-neutral-700"
            >
              SMS text (optional, leave blank to use the title and message)
            </label>
            <textarea
              id="ann-sms"
              rows={2}
              maxLength={SMS_MAX}
              value={form.smsMessage}
              onChange={(e) => update("smsMessage", e.target.value)}
              placeholder="A short version for phones"
              className={`${FIELD} mt-1.5 resize-none bg-white`}
            />
            <p className="mt-3 text-[11px] font-medium text-neutral-700">
              Farmers will receive
            </p>
            <p className="mt-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900">
              {preview}
            </p>
            <p className="mt-1 text-right text-[11px] text-neutral-500 tabular-nums">
              {preview.length}/160
            </p>
            <p className="text-[11px] text-neutral-500">
              Limited to 5 SMS announcements per day.
            </p>
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={!canSend}
            className="rounded-lg bg-[#286c34] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#21592b] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            {sending ? "Sending..." : "Send announcement"}
          </button>
        </div>
      </form>

      {/* History */}
      <section className={`${CARD} mt-5 overflow-hidden`}>
        <h2 className="px-6 pb-4 pt-6 text-base font-semibold text-neutral-900">
          Sent announcements
        </h2>
        {loading ? (
          <LoadingState message="Loading announcements..." />
        ) : loadError ? (
          <ErrorState message={loadError} onRetry={load} />
        ) : items.length === 0 ? (
          <p className="border-t border-neutral-100 px-6 py-8 text-center text-xs text-neutral-500">
            No announcements yet.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100 border-t border-neutral-100">
            {items.map((a) => (
              <li key={a.id} className="px-6 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-neutral-900">
                    {a.title}
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    {formatWhen(a.createdAt)}
                  </p>
                </div>
                <p className="mt-1 whitespace-pre-line text-xs text-neutral-700">
                  {a.message}
                </p>
                <p className="mt-2 text-[11px] text-neutral-500">
                  {a.audience === "area"
                    ? "Members and non-members"
                    : "Cooperative members"}{" "}
                  &middot; {a.recipientCount} recipient
                  {a.recipientCount === 1 ? "" : "s"}
                  {a.smsText ? ` · ${a.smsCount} SMS` : " · No SMS"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
