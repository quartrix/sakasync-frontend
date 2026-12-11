// Display-only helpers. All dates are "YYYY-MM-DD" strings so there are no timezone shifts.
const MONTHS = [
  "Jan.",
  "Feb.",
  "Mar.",
  "Apr.",
  "May",
  "Jun.",
  "Jul.",
  "Aug.",
  "Sep.",
  "Oct.",
  "Nov.",
  "Dec.",
];

export const toKey = (year, month, day) =>
  `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

export const parseKey = (key) => {
  const [year, month, day] = key.split("-").map(Number);
  return { year, month: month - 1, day };
};

export const todayKey = () => {
  const now = new Date();
  return toKey(now.getFullYear(), now.getMonth(), now.getDate());
};

export const addDays = (key, amount) => {
  const { year, month, day } = parseKey(key);
  const date = new Date(year, month, day + amount, 12);
  return toKey(date.getFullYear(), date.getMonth(), date.getDate());
};

// Every date from start to end, inclusive
export const eachDayKey = (startKey, endKey) => {
  const keys = [];
  let current = startKey;
  while (current <= endKey && keys.length < 400) {
    keys.push(current);
    current = addDays(current, 1);
  }
  return keys;
};

export const formatDay = (key) => {
  const { year, month, day } = parseKey(key);
  return `${MONTHS[month]} ${day}, ${year}`;
};

// "Nov. 22, 2026" or "Nov. 22 – 24, 2026" or "Nov. 30 – Dec. 2, 2026"
export const formatRange = (startKey, endKey) => {
  if (!startKey) return "";
  if (!endKey || endKey === startKey) return formatDay(startKey);

  const start = parseKey(startKey);
  const end = parseKey(endKey);

  if (start.year !== end.year)
    return `${formatDay(startKey)} – ${formatDay(endKey)}`;
  if (start.month !== end.month) {
    return `${MONTHS[start.month]} ${start.day} – ${MONTHS[end.month]} ${end.day}, ${end.year}`;
  }
  return `${MONTHS[start.month]} ${start.day} – ${end.day}, ${end.year}`;
};

export const formatPeso = (value) =>
  `₱${Number(value).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const formatPesoWhole = (value) =>
  `₱${Number(value).toLocaleString("en-PH")}`;

// "20 Dec 2026"
export const formatShortDate = (date) => {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

// "18–19 Dec" or "21 Dec" or "30 Dec – 2 Jan". Add withYear for "18–19 Dec 2026".
export const formatDayRange = (startKey, endKey, withYear = false) => {
  if (!startKey) return "";
  const SHORT = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const start = parseKey(startKey);
  const end = parseKey(endKey || startKey);
  const year = withYear ? ` ${end.year}` : "";

  if (start.year !== end.year || start.month !== end.month) {
    const startYear =
      start.year !== end.year && withYear ? ` ${start.year}` : "";
    return `${start.day} ${SHORT[start.month]}${startYear} \u2013 ${end.day} ${SHORT[end.month]}${year}`;
  }
  if (start.day === end.day) return `${start.day} ${SHORT[start.month]}${year}`;
  return `${start.day}\u2013${end.day} ${SHORT[start.month]}${year}`;
};
