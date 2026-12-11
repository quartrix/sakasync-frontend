import { useState } from "react";
import { parseKey, toKey, todayKey } from "../utils/format";

const WEEKDAYS = ["S", "M", "T", "W", "TH", "F", "S"];

// Display only. The page decides which days are unavailable (from the backend).
export default function CalendarView({
  startDate = "",
  endDate = "",
  isDisabledDay = () => false,
  onDayClick,
}) {
  const today = parseKey(todayKey());
  const [view, setView] = useState({ year: today.year, month: today.month });

  const monthLabel = new Date(view.year, view.month, 1).toLocaleDateString(
    "en-US",
    {
      month: "long",
      year: "numeric",
    },
  );
  const leadingBlanks = new Date(view.year, view.month, 1).getDay();
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const isCurrentMonth = view.year === today.year && view.month === today.month;

  const goToMonth = (offset) => {
    const next = new Date(view.year, view.month + offset, 1);
    setView({ year: next.getFullYear(), month: next.getMonth() });
  };

  return (
    <div>
      <div className="flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={() => goToMonth(-1)}
          disabled={isCurrentMonth}
          aria-label="Previous month"
          className="px-2 text-lg text-neutral-800 disabled:text-neutral-300 disabled:cursor-not-allowed cursor-pointer"
        >
          &lsaquo;
        </button>
        <p className="min-w-36 text-center text-sm font-medium text-neutral-900">
          {monthLabel}
        </p>
        <button
          type="button"
          onClick={() => goToMonth(1)}
          aria-label="Next month"
          className="px-2 text-lg text-neutral-800 cursor-pointer"
        >
          &rsaquo;
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-y-1 text-center">
        {WEEKDAYS.map((day, index) => (
          <span
            key={day + index}
            className="py-1 text-[11px] font-medium text-neutral-700"
          >
            {day}
          </span>
        ))}

        {Array.from({ length: leadingBlanks }).map((_, index) => (
          <span key={`blank-${index}`} />
        ))}

        {Array.from({ length: daysInMonth }).map((_, index) => {
          const key = toKey(view.year, view.month, index + 1);
          const disabled = isDisabledDay(key);
          const isSelected = key === startDate || key === endDate;
          const inRange =
            startDate && endDate && key > startDate && key < endDate;

          return (
            <div
              key={key}
              className={`flex justify-center ${inRange ? "bg-neutral-100" : ""}`}
            >
              <button
                type="button"
                disabled={disabled}
                onClick={() => onDayClick?.(key)}
                aria-label={key}
                aria-pressed={isSelected}
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs transition ${
                  isSelected
                    ? "bg-black font-semibold text-white"
                    : disabled
                      ? "cursor-not-allowed text-neutral-400 line-through"
                      : "text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                }`}
              >
                {index + 1}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
