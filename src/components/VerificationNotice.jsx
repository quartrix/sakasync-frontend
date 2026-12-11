import { Clock, Lock, ShieldX } from "lucide-react";

const COPY = {
  rejected: {
    Icon: ShieldX,
    tone: "border-red-200 bg-red-50 text-red-800",
    title: "Your registration was not approved",
    text: "You can still look around. To reserve equipment or join a pool, contact your cooperative or LGU office. The reason is in Updates.",
  },
  suspended: {
    Icon: ShieldX,
    tone: "border-red-200 bg-red-50 text-red-800",
    title: "Your account is suspended",
    text: "Please contact your cooperative office.",
  },
  default: {
    Icon: Clock,
    tone: "border-amber-200 bg-amber-50 text-amber-900",
    title: "Your account is being verified",
    text: "You can look around while you wait. Reserving equipment, joining pools and sending requests will unlock once your cooperative verifies your account.",
  },
};

/** Page-wide notice for an unverified farmer (shown by the farmer layout). */
export function VerificationBanner({ status }) {
  const c = COPY[status] || COPY.default;
  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-2xl border px-4 py-3 ${c.tone}`}
    >
      <c.Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-semibold">{c.title}</p>
        <p className="mt-0.5 text-xs leading-relaxed opacity-90">{c.text}</p>
      </div>
    </div>
  );
}

/** Small note under an action button that only verified accounts can use. */
export function VerifiedOnlyNote({ className = "" }) {
  return (
    <p
      className={`flex items-center justify-center gap-1.5 text-xs text-neutral-600 ${className}`}
    >
      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
      Available once your account is verified
    </p>
  );
}
