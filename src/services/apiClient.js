// SakaSync API client.
//
// The pages call the functions below and expect the camelCase shapes described in each comment.
// The backend (api-gateway, see backend/*/API.md) speaks snake_case inside an envelope
// { success, message, data }. This file is the ONE place that translates between the two, so the
// pages never need to know backend paths or field names.
//
// URL of the api-gateway: set VITE_API_URL in .env (no trailing /api). Production must be https://.
const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:3000"
).replace(/\/$/, "");

const TOKEN_KEY = "token";
const REFRESH_KEY = "refreshToken";
const USER_KEY = "user";

// ---------- Low-level request ----------

let refreshing = null; // one refresh at a time, shared by parallel requests

async function refreshSession() {
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) return false;
  refreshing ||= (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) {
        // The server refused the session itself (expired, suspended): log out instead of
        // failing on every page. A busy or unreachable server keeps the session.
        if ([401, 403].includes(res.status)) endSession();
        return false;
      }
      const body = await res.json().catch(() => ({}));
      saveSession(body?.data);
      return Boolean(body?.data?.access_token);
    } catch {
      return false;
    } finally {
      setTimeout(() => (refreshing = null), 0);
    }
  })();
  return refreshing;
}

function saveSession(session) {
  if (!session) return;
  if (session.access_token)
    localStorage.setItem(TOKEN_KEY, session.access_token);
  if (session.refresh_token)
    localStorage.setItem(REFRESH_KEY, session.refresh_token);
  if (session.user)
    localStorage.setItem(USER_KEY, JSON.stringify(session.user));
}

export const SESSION_ENDED_EVENT = "sakasync:session-ended";

function endSession() {
  clearSession();
  window.dispatchEvent(new Event(SESSION_ENDED_EVENT));
}

// Which area the signed-in account belongs to: "admin", "farmer", or null when signed out
export function getSessionRole() {
  const user = currentUser();
  if (!user || !localStorage.getItem(TOKEN_KEY)) return null;
  return user.role === "coop_admin" ? "admin" : "farmer";
}

function clearSession() {
  photoCache.forEach((loading) =>
    loading.then(URL.revokeObjectURL).catch(() => {}),
  );
  photoCache.clear();
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

const currentUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || "null");
  } catch {
    return null;
  }
};

function firstDetail(body) {
  const d = body?.error?.details;
  return Array.isArray(d) && d[0]?.message
    ? `${d[0].field ? `${d[0].field}: ` : ""}${d[0].message}`
    : "";
}

// Sends a request to the gateway and returns the envelope's `data` (or the raw file with `asBlob`).
export async function apiRequest(endpoint, options = {}, retried = false) {
  const { asBlob, ...init } = options;
  const token = localStorage.getItem(TOKEN_KEY);
  const isFormData = options.body instanceof FormData;

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...init,
    headers: {
      ...(isFormData || !options.body
        ? {}
        : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (asBlob && response.ok) return response.blob();

  const body = await response.json().catch(() => ({}));

  // Access tokens are short-lived: refresh once and repeat the request
  if (
    response.status === 401 &&
    !retried &&
    body?.error?.code === "TOKEN_EXPIRED" &&
    (await refreshSession())
  ) {
    return apiRequest(endpoint, options, true);
  }

  if (!response.ok) {
    const waking = [502, 503, 504].includes(response.status);
    const error = new Error(
      (body?.error?.code === "VALIDATION_ERROR" && firstDetail(body)) ||
        body?.message ||
        (waking
          ? "The server is waking up. Please try again in a few seconds."
          : "Something went wrong. Please try again."),
    );
    error.status = response.status;
    error.code = body?.error?.code;
    throw error;
  }

  return body && "data" in body ? body.data : body;
}

const get = (endpoint) => apiRequest(endpoint, { method: "GET" });
const post = (endpoint, data, headers) =>
  apiRequest(endpoint, {
    method: "POST",
    body: JSON.stringify(data ?? {}),
    headers,
  });
const patch = (endpoint, data) =>
  apiRequest(endpoint, { method: "PATCH", body: JSON.stringify(data) });

// ---------- Equipment photos ----------

// Photos need the access token, which a plain <img src> cannot send. Pages get this path as
// imageUrl and <PhotoFrame> turns it into something the browser can show.
const photoPath = (e) =>
  e.photo_updated_at
    ? `/api/equipment/${encodeURIComponent(e.id)}/photo?v=${encodeURIComponent(e.photo_updated_at)}`
    : "";

const photoCache = new Map(); // path -> promise of an object URL; the ?v= changes with the photo

export function loadPhoto(path) {
  if (!photoCache.has(path)) {
    const loading = apiRequest(path, { asBlob: true }).then((blob) =>
      URL.createObjectURL(blob),
    );
    loading.catch(() => photoCache.delete(path)); // allow a later retry
    photoCache.set(path, loading);
  }
  return photoCache.get(path);
}

// Phone photos are several MB: shrink to a web-sized JPG before uploading
async function shrinkPhoto(file, maxSide = 1280) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(
      "This photo could not be read. Please choose a JPG, PNG, or WebP image.",
    );
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // JPG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.82),
  );
  if (!blob) throw new Error("This photo could not be processed.");
  return blob;
}

// [FRONTEND -> BACKEND] PUT /api/equipment/:id/photo (raw image body)
const uploadPhoto = (id, blob) =>
  apiRequest(`/api/equipment/${encodeURIComponent(id)}/photo`, {
    method: "PUT",
    body: blob,
    headers: { "Content-Type": blob.type },
  });

// ---------- Helpers ----------

// Builds "?a=1&b=2", skipping empty values
const toQuery = (filters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== "" && value != null) params.set(key, value);
  });
  const text = params.toString();
  return text ? `?${text}` : "";
};

const itemsOf = (data) =>
  Array.isArray(data) ? data : data?.items || data?.data || [];

// Reads every page of a list endpoint (cooperative-sized data; capped for safety)
async function getAll(endpoint, filters = {}, maxPages = 10) {
  const all = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const data = await get(
      `${endpoint}${toQuery({ ...filters, page, page_size: 100 })}`,
    );
    const items = itemsOf(data);
    all.push(...items);
    const total = Number(data?.total);
    if (!items.length || items.length < 100 || (total && all.length >= total))
      break;
  }
  return all;
}

const paginate = (rows, page = 1, pageSize = 10) => {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
  return {
    rows: rows.slice((current - 1) * pageSize, current * pageSize),
    total: rows.length,
    page: current,
    totalPages,
  };
};

const pct = (part, whole) =>
  whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0;
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const shortCode = (prefix, id) =>
  `${prefix}-${String(id || "")
    .replace(/-/g, "")
    .slice(0, 6)
    .toUpperCase()}`;
const titleCase = (s) =>
  String(s || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
const matchesText = (search, ...values) => {
  const q = String(search || "")
    .trim()
    .toLowerCase();
  return (
    !q ||
    values.some((v) =>
      String(v || "")
        .toLowerCase()
        .includes(q),
    )
  );
};

// The cooperative runs on Philippine time. "YYYY-MM-DD" day keys <-> ISO instants.
const PH = "+08:00";
const dayStart = (key) => new Date(`${key}T00:00:00${PH}`);
const addDaysKey = (key, n) => {
  const d = dayStart(key);
  d.setUTCDate(d.getUTCDate() + n);
  return toDayKey(d);
};
const toDayKey = (value) =>
  new Date(new Date(value).getTime() + 8 * 3600_000).toISOString().slice(0, 10);
// Windows end at midnight of the next day: this is the last day they include
const lastDayKey = (end) => toDayKey(new Date(end).getTime() - 1);

// Inclusive day range -> booking window. A start on "today" begins a minute from now,
// because the backend refuses windows that start in the past.
function bookingWindow(startDate, endDate) {
  const start = dayStart(startDate);
  const soon = new Date(Date.now() + 60_000);
  return {
    start_at: (start < soon ? soon : start).toISOString(),
    end_at: dayStart(addDaysKey(endDate || startDate, 1)).toISOString(),
  };
}

const membershipLabel = (role) =>
  role === "farmer_member"
    ? "Member"
    : role === "coop_admin"
      ? "Administrator"
      : "Non-member";

const STATUS_LABELS = {
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
  completed: "Completed",
};

// ---------- Auth ----------

// [FRONTEND -> BACKEND] POST /api/auth/login  { login_id, password }
// [BACKEND -> FRONTEND] { token, user: { id, role: "farmer" | "admin", ... } }
export async function loginUser(payload) {
  const data = await post("/api/auth/login", {
    login_id: String(payload.identifier || "").trim(),
    password: payload.password,
  });
  saveSession(data);
  const user = data?.user || {};
  const role = user.role === "coop_admin" ? "admin" : "farmer";
  if (payload.role && payload.role !== role) {
    clearSession();
    throw new Error(
      role === "admin"
        ? "This is an administrator account. Please use the Admin log in."
        : "This is a farmer account. Please use the Farmer log in.",
    );
  }
  return {
    token: data?.access_token,
    user: {
      id: user.user_id,
      role,
      backendRole: user.role,
      fullName: user.full_name,
      loginId: user.login_id,
      accountStatus: user.account_status,
    },
  };
}

// [FRONTEND -> BACKEND] POST /api/auth/register (JSON). The backend has no photo upload yet,
//   so the ID and selfie photos are not sent; KYC is matched against the LGU registry instead.
// [BACKEND -> FRONTEND] { age, farmerId, kycStatus }
export async function registerFarmer(payload) {
  const f = payload.formData;
  const birthYear = Number(f.get("birthYear"));
  const age = new Date().getFullYear() - birthYear;
  const data = await post("/api/auth/register", {
    full_name: f.get("fullName"),
    farmer_id: f.get("farmerId"),
    password: f.get("password"),
    birth_year: birthYear,
    age,
    sex: String(f.get("sex") || "").toLowerCase(),
    contact_number: f.get("contactNumber"),
    phone_code: f.get("phoneCode"),
    address: f.get("address"),
  });
  return {
    age,
    farmerId: data?.farmer_id,
    kycStatus:
      data?.account_status === "verified" ? "Verified" : "Under review",
  };
}

// [FRONTEND -> BACKEND] POST /api/auth/register/phone-code  { contact_number }
// Texts a 6-digit code to the number; registration must include it as phone_code.
// [BACKEND -> FRONTEND] { ttl_minutes }
export async function requestPhoneCode(contactNumber) {
  return post("/api/auth/register/phone-code", {
    contact_number: String(contactNumber || "").replace(/\s+/g, ""),
  });
}

// [FRONTEND -> BACKEND] POST /api/auth/password-reset/request  { login_id }
// The backend always answers 202 and texts a 6-digit code to the registered number.
export async function requestPasswordReset(payload) {
  return post("/api/auth/password-reset/request", {
    login_id: String(payload.identifier || "").trim(),
  });
}

// The backend checks the code only when the new password is submitted, so this step just
// checks the format and carries the code forward as the reset token.
export async function verifyResetCode(payload) {
  const code = String(payload.code || "").trim();
  if (!/^\d{6}$/.test(code)) throw new Error("Enter the 6-digit code.");
  return { resetToken: code };
}

// [FRONTEND -> BACKEND] POST /api/auth/password-reset/confirm { login_id, code, new_password }
export async function completePasswordReset(payload) {
  return post("/api/auth/password-reset/confirm", {
    login_id: String(payload.identifier || "").trim(),
    code: String(payload.code || payload.resetToken || "").trim(),
    new_password: payload.newPassword,
  });
}

// [FRONTEND -> BACKEND] POST /api/auth/logout. Always clear the local session.
export async function logoutUser() {
  try {
    return await post("/api/auth/logout");
  } finally {
    clearSession();
  }
}

// ---------- Account status (verified accounts may act; others may only browse) ----------

export const ACCOUNT_STATUS_EVENT = "sakasync:account-status";

// Status saved at login (null when not logged in)
export function getStoredAccountStatus() {
  return currentUser()?.account_status || null;
}

// [FRONTEND <-> BACKEND] GET /api/auth/me: re-read the status so a farmer who was
// verified while logged in is unlocked without logging out.
export async function refreshAccountStatus() {
  const me = await get("/api/auth/me");
  const user = currentUser();
  if (user && me?.account_status && user.account_status !== me.account_status) {
    localStorage.setItem(
      USER_KEY,
      JSON.stringify({ ...user, account_status: me.account_status }),
    );
    window.dispatchEvent(new Event(ACCOUNT_STATUS_EVENT));
  }
  return me?.account_status || null;
}

// ---------- Farmer profile ----------

const toProfile = (me) => ({
  id: me.user_id,
  fullName: me.full_name,
  farmerId: me.farmer_id || me.admin_id,
  membershipStatus: membershipLabel(me.role),
  role: me.role,
  accountStatus: me.account_status,
  cooperativeName: me.cooperative_name || "",
  address: me.address || "",
  contactNumber: me.contact_number || "",
  age: me.age,
  birthYear: me.birth_year != null ? String(me.birth_year) : "",
  sex: me.sex,
});

// [FRONTEND <-> BACKEND] GET /api/auth/me
export async function getFarmerProfile() {
  return toProfile(await get("/api/auth/me"));
}

// [FRONTEND -> BACKEND] POST /api/auth/me/phone-code  { contact_number }  (signed in)
// Texts a 6-digit code to the farmer's NEW number; changing the number then requires it.
export async function requestMyPhoneCode(contactNumber) {
  return post("/api/auth/me/phone-code", {
    contact_number: String(contactNumber || "").replace(/[\s-]+/g, ""),
  });
}

// [FRONTEND -> BACKEND] PATCH /api/auth/me  { address } | { contact_number, phone_code } | { birth_year, age }
export async function updateFarmerAccount(updates) {
  const body = {};
  if (updates.address != null) body.address = updates.address;
  if (updates.contactNumber != null)
    body.contact_number = updates.contactNumber;
  if (updates.phoneCode != null) body.phone_code = updates.phoneCode;
  if (updates.sex != null) body.sex = String(updates.sex).toLowerCase();
  if (updates.birthYear != null) {
    body.birth_year = Number(updates.birthYear);
    body.age = new Date().getFullYear() - body.birth_year;
  }
  return toProfile(await patch("/api/auth/me", body));
}

// ---------- Updates / Reserved ----------

// [FRONTEND <-> BACKEND] GET /api/notifications
export async function getFarmerNotifications() {
  const data = await get("/api/notifications?page_size=50");
  return {
    notifications: itemsOf(data).map((n) => ({
      id: n.id,
      title: n.title,
      message: n.message,
      isRead: Boolean(n.read),
      createdAt: n.created_at,
      type: n.type,
    })),
  };
}

// [FRONTEND -> BACKEND] POST /api/notifications/:id/read
export async function markNotificationRead(id) {
  return post(`/api/notifications/${encodeURIComponent(id)}/read`, {});
}

// [FRONTEND -> BACKEND] POST /api/notifications/read-all
export async function markAllNotificationsRead() {
  return post("/api/notifications/read-all", {});
}

// [FRONTEND <-> BACKEND] GET /api/reservations (the farmer's own)
export async function getFarmerReservations() {
  const items = await getAll("/api/reservations", { sort: "-start_at" }, 3);
  return {
    reservations: items.map((r) => ({
      id: r.id,
      equipmentName: r.equipment?.name || "Equipment",
      reservationDate: r.start_at,
      endDate: r.end_at,
      cooperativeName: "",
      location: r.equipment?.location || "",
      imageUrl: "",
      status: r.status,
      statusLabel: STATUS_LABELS[r.status] || titleCase(r.status),
      totalPrice: r.total_amount,
      quantity: r.quantity,
    })),
  };
}

// ---------- Equipment categories ----------

// Categories are free text in the backend: the common defaults plus any others already in use
const DEFAULT_CATEGORIES = [
  "Dryer",
  "Harvester",
  "Thresher",
  "Tiller",
  "Tractor",
  "Water pump",
];
const categoryOptions = (equipment) =>
  [
    ...new Set([
      ...DEFAULT_CATEGORIES,
      ...equipment.map((e) => e.category).filter(Boolean),
    ]),
  ]
    .sort()
    .map((name) => ({ id: name, name }));

// ---------- Explore: equipment ----------

// Favorites are a personal bookmark kept on this device, separately for each account
const favoritesKey = () => `favorites:${currentUser()?.user_id || ""}`;
const favoriteIds = () => {
  try {
    const ids = JSON.parse(localStorage.getItem(favoritesKey()) || "[]");
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
};
export async function toggleFavorite(id, isFavorite) {
  const others = favoriteIds().filter((x) => x !== id);
  localStorage.setItem(
    favoritesKey(),
    JSON.stringify(isFavorite ? [...others, id] : others),
  );
}

const toEquipmentCard = (e) => ({
  id: e.id,
  name: e.name,
  category: e.category,
  location: e.location || "",
  pricePerDay: e.price?.rate ?? e.rental_rate ?? null,
  rateUnit: e.rate_unit,
  rating: null,
  imageUrl: photoPath(e),
  isFavorite: favoriteIds().includes(e.id),
  isBookable: e.is_bookable,
});

// Is the item free for the searched dates? The calendar counts reservations and maintenance.
// If it cannot be read the item stays listed: the backend checks again when booking.
async function isFreeOn(e, { startDate, endDate, quantity }) {
  try {
    const cal = await get(
      `/api/equipment/${encodeURIComponent(e.id)}/calendar${toQuery(bookingWindow(startDate, endDate))}`,
    );
    return (
      cal.is_available_for_booking &&
      cal.units_available >= (Number(quantity) || 1)
    );
  } catch {
    return true;
  }
}

// [FRONTEND <-> BACKEND] GET /api/equipment?category= (+ /:id/calendar when dates were chosen)
// [BACKEND -> FRONTEND] { categories, popular, sections }
export async function getEquipmentExplore(filters = {}) {
  const items = await getAll("/api/equipment", {
    category: filters.category || undefined,
    sort: "name",
  });
  let visible = items.filter(
    (e) =>
      matchesText(filters.location, e.location, e.cooperative_name) &&
      (!filters.quantity || e.quantity >= Number(filters.quantity)),
  );
  if (filters.startDate) {
    const free = await Promise.all(visible.map((e) => isFreeOn(e, filters)));
    visible = visible.filter((_, i) => free[i]);
  }
  const byCategory = new Map();
  visible.forEach((e) => {
    const key = e.category || "Other";
    if (!byCategory.has(key)) byCategory.set(key, []);
    byCategory.get(key).push(toEquipmentCard(e));
  });
  return {
    categories: categoryOptions(visible),
    popular: visible
      .filter((e) => e.is_bookable)
      .slice(0, 8)
      .map(toEquipmentCard),
    sections: [...byCategory.entries()].map(([name, list]) => ({
      id: name,
      title: name,
      items: list,
    })),
  };
}

// [FRONTEND <-> BACKEND] GET /api/equipment/:id + /calendar (next 90 days)
// [BACKEND -> FRONTEND] { id, name, subtitle, location, availableQuantity, pricePerDay,
//   organizerName, organizerLocation, about, imageUrls, isFavorite, unavailableDates, freeUnits }
//   availableQuantity = units free today; freeUnits = { "YYYY-MM-DD": units free that day }
export async function getEquipmentDetail(equipmentId) {
  const id = encodeURIComponent(equipmentId);
  const e = await get(`/api/equipment/${id}`);
  const freeUnits = {};
  try {
    const from = new Date();
    const to = new Date(from.getTime() + 90 * 86_400_000);
    const cal = await get(
      `/api/equipment/${id}/calendar${toQuery({ start_at: from.toISOString(), end_at: to.toISOString() })}`,
    );
    // Reservations and maintenance, day by day. The backend re-checks when booking.
    (cal?.days || []).forEach((d) => {
      freeUnits[d.date] = d.units_available;
    });
  } catch {
    /* calendar is indicative only */
  }
  return {
    id: e.id,
    name: e.name,
    subtitle: e.category,
    location: e.location || "",
    availableQuantity: freeUnits[toDayKey(new Date())] ?? e.quantity,
    quantity: e.quantity,
    freeUnits,
    pricePerDay: e.price?.rate ?? e.rental_rate,
    rateUnit: e.rate_unit,
    organizerName: e.cooperative_name || "Cooperative",
    organizerLocation: e.location || "",
    about: e.description || "",
    imageUrls: e.photo_updated_at ? [photoPath(e)] : [],
    isFavorite: favoriteIds().includes(e.id),
    isBookable: e.is_bookable,
    unavailableDates: Object.keys(freeUnits).filter((k) => freeUnits[k] < 1),
  };
}

// [FRONTEND -> BACKEND] GET /api/equipment/:id/quote?start_at=&end_at=&quantity=
// [BACKEND -> FRONTEND] { days, totalPrice, breakdown: [{ label, amount }] }
export async function getReservationQuote(payload) {
  const w = bookingWindow(payload.startDate, payload.endDate);
  const data = await get(
    `/api/equipment/${encodeURIComponent(payload.equipmentId)}/quote${toQuery({ ...w, quantity: payload.quantity || 1 })}`,
  );
  const q = data?.quote || data?.quotes?.[data?.pricing_type] || data;
  const unit = q.rate_unit === "per_hour" ? "hour" : "day";
  return {
    days: q.billable_units,
    totalPrice: q.total_amount,
    breakdown: [
      {
        label: `${q.applied_rate} x ${q.billable_units} ${unit}${q.billable_units === 1 ? "" : "s"} x ${q.quantity}`,
        amount: q.total_amount,
      },
    ],
  };
}

// [FRONTEND -> BACKEND] POST /api/reservations  { equipment_id, start_at, end_at, quantity, remarks }
// Payment is recorded later by the cooperative, so the chosen method goes in the remarks.
// When the answer is lost (connection, server restart) the booking may exist already: the same
// request is repeated with the same key, so trying again can never book twice.
let unansweredBooking = null; // { signature, key, body }

export async function createReservation(payload) {
  const signature = JSON.stringify([
    payload.equipmentId,
    payload.startDate,
    payload.endDate,
    payload.quantity,
    payload.paymentMethod,
  ]);
  if (unansweredBooking?.signature !== signature) {
    const key =
      globalThis.crypto?.randomUUID?.().replace(/-/g, "") ||
      `r${Date.now()}${Math.random().toString(36).slice(2, 10)}`;
    unansweredBooking = {
      signature,
      key: key.slice(0, 64),
      body: {
        equipment_id: payload.equipmentId,
        ...bookingWindow(payload.startDate, payload.endDate),
        quantity: payload.quantity || 1,
        remarks: payload.paymentMethod
          ? `Preferred payment: ${payload.paymentMethod}`
          : undefined,
      },
    };
  }
  const { key, body } = unansweredBooking;
  try {
    const r = await post("/api/reservations", body, { "Idempotency-Key": key });
    unansweredBooking = null;
    return { id: r.id, status: r.status };
  } catch (err) {
    if (err.status && err.status < 500) unansweredBooking = null; // refused: nothing was saved
    throw err;
  }
}

// ---------- Explore: bulk pools ----------

// A product's category is optional in the backend: its own name stands in when there is none
const poolCategory = (p) => p.product?.category || p.product?.name || "Other";

const toPoolCard = (p) => ({
  id: p.id,
  name: p.product?.name,
  price: p.unit_price ?? p.bulk_unit_price ?? null,
  unit: p.product?.unit,
  closesAt: p.deadline_at,
  currentQuantity: p.accumulated_quantity,
  targetQuantity: p.target_quantity ?? p.min_order_quantity,
  imageUrl: "",
});

// [FRONTEND <-> BACKEND] GET /api/pools?status=open
// [BACKEND -> FRONTEND] { open: [...], recommended: [...], canRequestPool }
export async function getPoolsExplore(filters = {}) {
  const pools = await getAll("/api/pools", {
    status: "open",
    sort: "deadline_at",
  });
  const visible = pools.filter(
    (p) =>
      (!filters.category || poolCategory(p) === filters.category) &&
      (!filters.quantity ||
        p.max_per_participant == null ||
        p.max_per_participant >= Number(filters.quantity)),
  );
  const open = visible.map(toPoolCard);
  return {
    open,
    // Closest to their minimum first: the pools where joining helps most
    recommended: [...visible]
      .filter((p) => !p.threshold_reached)
      .sort((a, b) => a.remaining_to_minimum - b.remaining_to_minimum)
      .slice(0, 4)
      .map(toPoolCard),
    canRequestPool: currentUser()?.role === "farmer_member",
  };
}

// [FRONTEND <-> BACKEND] GET /api/pools/:id
export async function getPoolDetail(poolId) {
  const p = await get(`/api/pools/${encodeURIComponent(poolId)}`);
  const target = p.target_quantity ?? p.min_order_quantity;
  const remaining = Math.max(0, round2(target - p.accumulated_quantity));
  const mine = p.my_participation;
  const unit = p.product?.unit || "";
  return {
    id: p.id,
    name: p.product?.name,
    unit,
    unitLabel: unit === "bag" ? "bags" : unit,
    pricePerUnit: p.unit_price ?? p.bulk_unit_price,
    priceIsFinal: Boolean(p.unit_price_is_final),
    closesAt: lastDayKey(p.deadline_at),
    currentQuantity: p.accumulated_quantity,
    targetQuantity: target,
    percent: pct(p.accumulated_quantity, target),
    remainingQuantity: remaining,
    minOrder: p.min_per_participant ?? 1,
    orderStep: 1,
    maxOrder:
      p.max_per_participant ??
      Math.max(remaining, p.min_per_participant ?? 1, 1000),
    organizerName: "Cooperative",
    organizerLocation: "",
    imageUrl: "",
    isOpen:
      p.status === "open" &&
      new Date(p.deadline_at) > new Date() &&
      (!p.opening_at || new Date(p.opening_at) <= new Date()),
    myParticipation: mine
      ? { id: mine.id, status: mine.status, quantity: mine.requested_quantity }
      : null,
  };
}

// Price = the backend's unit price for this farmer x quantity (rounded to the centavo)
export async function getPoolQuote(payload) {
  const pool = await getPoolDetail(payload.poolId);
  return { totalPrice: round2(pool.pricePerUnit * Number(payload.quantity)) };
}

// [FRONTEND -> BACKEND] POST /api/pools/:id/join  { quantity }
export async function joinPool(payload) {
  const joined = await post(
    `/api/pools/${encodeURIComponent(payload.poolId)}/join`,
    { quantity: Number(payload.quantity) },
  );
  const part = joined?.participation;
  const pool = await getPoolDetail(payload.poolId);
  return {
    id: part?.id,
    status: part?.status,
    totalPrice:
      part?.total_due ?? round2(pool.pricePerUnit * Number(payload.quantity)),
    pool: {
      currentQuantity: pool.currentQuantity,
      targetQuantity: pool.targetQuantity,
      percent: pool.percent,
    },
  };
}

// Only cooperative members may request pools (decided by the backend; mirrored here for the UI)
export async function getPoolRequestOptions() {
  const me = await get("/api/auth/me");
  return { canRequestPool: me.role === "farmer_member" };
}

// [FRONTEND -> BACKEND] POST /api/pools/requests  { request_type: "new_pool", proposed_name, proposed_unit }
export async function createPoolRequest(payload) {
  const r = await post("/api/pools/requests", {
    request_type: "new_pool",
    proposed_name: String(payload.name || "").trim(),
    proposed_unit: String(payload.unit || "unit").trim(),
    ...(payload.quantity
      ? { requested_quantity: Number(payload.quantity) }
      : {}),
    ...(payload.notes ? { notes: payload.notes } : {}),
  });
  return { id: r.id, status: r.status };
}

// [BACKEND -> FRONTEND] { equipment: [{ id, name }], pools: [{ id, name, unit }] }
export async function getSearchSuggestions() {
  const [equipment, pools] = await Promise.all([
    getAll("/api/equipment", { sort: "name" }),
    getAll("/api/pools", { status: "open" }).catch(() => []),
  ]);
  const poolUnits = new Map(); // category -> the units its pools are measured in
  pools.forEach((p) => {
    const name = poolCategory(p);
    if (!poolUnits.has(name)) poolUnits.set(name, new Set());
    poolUnits.get(name).add(p.product?.unit);
  });
  // The id is what the Explore page filters by, so it must be the category name
  return {
    equipment: categoryOptions(equipment),
    pools: [...poolUnits.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, units]) => ({
        id: name,
        name,
        unit: units.size === 1 ? [...units][0] : undefined,
      })),
  };
}

// ---------- Admin ----------

const pendingUsers = async () => {
  const [a, b] = await Promise.all([
    getAll("/api/admin/users", { status: "pending_verification" }),
    getAll("/api/admin/users", { status: "needs_review" }),
  ]);
  return [...a, ...b].sort(
    (x, y) => new Date(x.created_at) - new Date(y.created_at),
  );
};

const countOf = async (endpoint, filters) =>
  Number(
    (await get(`${endpoint}${toQuery({ ...filters, page_size: 1 })}`))?.total,
  ) || 0;

// [BACKEND -> FRONTEND] { adminName, badges: { farmers, reservations, pools } }
export async function getAdminSummary() {
  const [me, farmers, reservations, requests] = await Promise.all([
    get("/api/auth/me"),
    pendingUsers()
      .then((l) => l.length)
      .catch(() => 0),
    countOf("/api/reservations", { status: "pending" }).catch(() => 0),
    countOf("/api/pools/requests", { status: "pending" }).catch(() => 0),
  ]);
  return {
    adminName: me.full_name,
    badges: { farmers, reservations, pools: requests },
  };
}

const PERIODS = [
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "90d", label: "Last 90 days", days: 90 },
  { key: "365d", label: "Last 12 months", days: 365 },
];
const periodOf = (key) => PERIODS.find((p) => p.key === key) || PERIODS[0];

async function utilization(days) {
  const to = new Date();
  const from = new Date(to.getTime() - days * 86_400_000);
  const prevFrom = new Date(from.getTime() - days * 86_400_000);
  const q = (a, b) =>
    get(
      `/api/reservations/utilization${toQuery({ from: a.toISOString(), to: b.toISOString() })}`,
    );
  const [now, before] = await Promise.all([
    q(from, to),
    q(prevFrom, from).catch(() => null),
  ]);
  const overall = (u) => {
    const items = u?.items || [];
    const booked = items.reduce((s, i) => s + i.booked_unit_hours, 0);
    const cap = items.reduce((s, i) => s + i.capacity_unit_hours, 0);
    return cap > 0 ? Math.round((booked / cap) * 100) : 0;
  };
  const percent = overall(now);
  return {
    percent,
    changePercent: before ? percent - overall(before) : 0,
    items: (now?.items || [])
      .sort((a, b) => b.utilization_pct - a.utilization_pct)
      .map((i) => ({
        id: i.equipment_id,
        name: i.name,
        percent: Math.round(i.utilization_pct),
      })),
  };
}

const poolProgress = (p) => {
  const target = p.target_quantity ?? p.min_order_quantity;
  return {
    id: p.id,
    name: p.product?.name,
    unit: p.product?.unit,
    currentQuantity: p.accumulated_quantity,
    targetQuantity: target,
    percent: pct(p.accumulated_quantity, target),
    closesAt: p.deadline_at,
  };
};

// [BACKEND -> FRONTEND] { utilization, attention: { total, items }, activePool }
export async function getAdminOverview() {
  const [util, farmers, reservations, requests, pools] = await Promise.all([
    utilization(30).catch(() => ({ percent: 0, changePercent: 0, items: [] })),
    pendingUsers()
      .then((l) => l.length)
      .catch(() => 0),
    countOf("/api/reservations", { status: "pending" }).catch(() => 0),
    countOf("/api/pools/requests", { status: "pending" }).catch(() => 0),
    get("/api/pools?status=open&sort=deadline_at&page_size=1")
      .then(itemsOf)
      .catch(() => []),
  ]);
  const items = [
    { key: "farmers", label: "Farmer verifications", count: farmers },
    { key: "reservations", label: "Reservation requests", count: reservations },
    { key: "pools", label: "Pool requests", count: requests },
  ];
  return {
    utilization: util,
    attention: { total: farmers + reservations + requests, items },
    activePool: pools[0] ? poolProgress(pools[0]) : null,
  };
}

// --- Farmer verification (KYC against the LGU registry) ---

const MATCH_LABEL = {
  match: "Registry match",
  partial_match: "Partial match",
  no_match: "Not in registry",
};
// The admin screens are about MEMBERSHIP. Page status <- backend account status + role:
//   "pending"  = registration not reviewed yet, OR verified non-member (can still be made a member)
//   "approved" = verified member        "rejected" = registration rejected
const UNREVIEWED = ["pending_verification", "needs_review"];
const pageStatus = (u) =>
  UNREVIEWED.includes(u.account_status) ||
  (u.account_status === "verified" && u.role === "farmer_nonmember")
    ? "pending"
    : u.account_status === "verified" && u.role === "farmer_member"
      ? "approved"
      : u.account_status === "rejected"
        ? "rejected"
        : u.account_status;

const nonMembers = async () => {
  const [verified, rejected] = await Promise.all([
    getAll("/api/admin/users", {
      status: "verified",
      role: "farmer_nonmember",
    }),
    getAll("/api/admin/users", { status: "rejected" }),
  ]);
  return [...verified, ...rejected];
};

// [FRONTEND <-> BACKEND] GET /api/admin/users?status=&role=&q=
//   tabs: pending = awaiting review, approved = members, rejected = non-members
export async function getAdminFarmers(filters = {}) {
  const tab = filters.status || "pending";
  const membersOnly = () =>
    getAll("/api/admin/users", { status: "verified", role: "farmer_member" });
  const [rows, pending, verified, rejected] = await Promise.all([
    tab === "pending"
      ? pendingUsers()
      : tab === "approved"
        ? membersOnly()
        : nonMembers(),
    pendingUsers()
      .then((l) => l.length)
      .catch(() => 0),
    countOf("/api/admin/users", {
      status: "verified",
      role: "farmer_member",
    }).catch(() => 0),
    nonMembers()
      .then((l) => l.length)
      .catch(() => 0),
  ]);
  let list = rows
    .filter((u) => u.role !== "coop_admin")
    .filter((u) => matchesText(filters.search, u.full_name, u.farmer_id));
  if (filters.sort === "name")
    list.sort((a, b) => a.full_name.localeCompare(b.full_name));
  else if (filters.sort === "newest")
    list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const pageData = paginate(list, filters.page, 10);
  return {
    farmers: pageData.rows.map((u) => ({
      id: u.user_id,
      fullName: u.full_name,
      registryId: u.farmer_id,
      registryResult: MATCH_LABEL[u.match_result] || "Not checked",
      registryMatch: u.match_result === "match",
      submittedAt: u.created_at,
      status: pageStatus(u),
    })),
    total: pageData.total,
    page: pageData.page,
    totalPages: pageData.totalPages,
    counts: { pending, approved: verified, rejected },
  };
}

// [FRONTEND <-> BACKEND] GET /api/admin/users/:id
export async function getAdminFarmer(farmerId) {
  const [u, queue] = await Promise.all([
    get(`/api/admin/users/${encodeURIComponent(farmerId)}`),
    pendingUsers().catch(() => []),
  ]);
  const d = u.match_details || {};
  const found = Boolean(d.farmer_id_found);
  const row = (key, label, submitted, matched) => ({
    key,
    label,
    submitted: submitted ?? "",
    registry: found ? (matched ? submitted : "Different") : "—",
    matched: Boolean(matched),
    matchLabel: !MATCH_LABEL[u.match_result]
      ? "Not checked"
      : !found
        ? "Not found"
        : matched
          ? "Matched"
          : "Mismatch",
  });
  const position = queue.findIndex((x) => x.user_id === u.user_id);
  const next = queue.find((x, i) => i > position && x.user_id !== u.user_id);
  const status = pageStatus(u);
  const decided = status !== "pending";
  return {
    id: u.user_id,
    fullName: u.full_name,
    applicationId: u.farmer_id,
    address: u.address,
    submittedAt: u.created_at,
    status,
    registryCheck: {
      checked: Boolean(MATCH_LABEL[u.match_result]),
      // Only accounts still awaiting a decision can be (re)checked
      canCheck: UNREVIEWED.includes(u.account_status),
      matched: u.match_result === "match",
      title: MATCH_LABEL[u.match_result] || "Registry not checked yet",
      message:
        u.match_result === "match"
          ? "Name, birth year and sex match the LGU registry."
          : u.match_result === "partial_match"
            ? "The Farmer ID is in the registry but some details differ."
            : u.match_result === "no_match"
              ? "This Farmer ID was not found in the uploaded LGU registry."
              : "Run the registry check to compare this registration with the uploaded LGU registry.",
      checkedAt: MATCH_LABEL[u.match_result] ? u.verification_updated_at : null,
    },
    fields: [
      row("farmerId", "Farmer ID", u.farmer_id, found),
      row("fullName", "Full name", u.full_name, d.name_match),
      row("birthYear", "Birth year", u.birth_year, d.birth_year_match),
      row("sex", "Sex", titleCase(u.sex), d.sex_match),
    ],
    idDocumentUrl: "",
    selfieUrl: "",
    queue: {
      position: position >= 0 ? position + 1 : null, // null: not waiting for review
      total: queue.length,
      nextId: next?.user_id || null,
    },
    decision: decided
      ? {
          status: u.account_status,
          note: u.verification_remarks || "",
          decidedAt: u.reviewed_at,
        }
      : null,
  };
}

// [FRONTEND <-> BACKEND] POST /api/admin/users/:id/registry-check
//   Manual LGU registry check, started by the admin (never automatic). Returns the refreshed application.
export async function checkAdminFarmerRegistry(farmerId) {
  await post(
    `/api/admin/users/${encodeURIComponent(farmerId)}/registry-check`,
    {},
  );
  return getAdminFarmer(farmerId);
}

// "Approve as member": verify the registration if it is not yet verified
//   (POST /api/admin/users/:id/verification { decision: "verify" }), then make the farmer a
//   member of the admin's cooperative (POST /api/admin/memberships { user_id }).
// "Reject": an unreviewed registration is rejected ({ decision: "reject", remarks });
//   a verified non-member's membership application is rejected
//   (POST /api/admin/memberships/rejections { user_id, remarks }). Both text the farmer the reason.
export async function decideAdminFarmer(payload) {
  const id = payload.farmerId;
  const u = await get(`/api/admin/users/${encodeURIComponent(id)}`);
  const unreviewed = UNREVIEWED.includes(u.account_status);
  const remarks = String(payload.note || "").trim();
  let status;

  if (payload.decision === "approve") {
    if (unreviewed)
      await post(`/api/admin/users/${encodeURIComponent(id)}/verification`, {
        decision: "verify",
        ...(remarks ? { remarks } : {}),
      });
    if (u.role !== "farmer_member")
      await post("/api/admin/memberships", {
        user_id: id,
        ...(remarks ? { remarks } : {}),
      });
    status = "approved";
  } else {
    if (remarks.length < 3)
      throw new Error(
        "Please add a reason (at least 3 characters) before rejecting.",
      );
    if (unreviewed) {
      await post(`/api/admin/users/${encodeURIComponent(id)}/verification`, {
        decision: "reject",
        remarks,
      });
    } else if (u.role !== "farmer_member") {
      await post("/api/admin/memberships/rejections", {
        user_id: id,
        remarks,
      });
    }
    status = "rejected";
  }

  const next = (await pendingUsers().catch(() => [])).find(
    (x) => x.user_id !== id,
  );
  return { status, nextId: next?.user_id || null };
}

// --- Equipment ---

// Units out on an approved reservation at this moment: Map of equipment id -> units
async function unitsRentedNow() {
  const now = Date.now();
  const rows = await getAll("/api/reservations", {
    status: "approved",
    from: new Date(now).toISOString(),
    to: new Date(now + 1000).toISOString(),
  });
  const units = new Map();
  rows.forEach((r) =>
    units.set(r.equipment_id, (units.get(r.equipment_id) || 0) + r.quantity),
  );
  return units;
}

// "rented" = every unit is out right now
const equipmentStatus = (e, rented) =>
  e.maintenance_status === "under_maintenance"
    ? "maintenance"
    : e.availability_status !== "available"
      ? "unavailable"
      : e.quantity > 0 && (rented.get(e.id) || 0) >= e.quantity
        ? "rented"
        : "available";
const EQUIPMENT_STATUS_LABEL = {
  available: "Available",
  rented: "Rented",
  maintenance: "Maintenance",
  unavailable: "Unavailable",
};

// [FRONTEND <-> BACKEND] GET /api/equipment (all of the cooperative's)
export async function getAdminEquipment(filters = {}) {
  const [all, rented] = await Promise.all([
    getAll("/api/equipment", { sort: "name" }),
    unitsRentedNow(),
  ]);
  const counts = { available: 0, rented: 0, maintenance: 0, total: all.length };
  all.forEach((e) => {
    const s = equipmentStatus(e, rented);
    if (s in counts) counts[s] += 1;
  });
  const list = all
    .filter((e) => !filters.status || equipmentStatus(e, rented) === filters.status)
    .filter((e) => matchesText(filters.search, e.name, e.category, e.id));
  const pageData = paginate(list, filters.page, 10);
  return {
    items: pageData.rows.map((e) => {
      const status = equipmentStatus(e, rented);
      return {
        id: e.id,
        name: e.name,
        recordId: shortCode("EQ", e.id),
        status,
        statusLabel: EQUIPMENT_STATUS_LABEL[status],
        memberRate: e.rental_rate,
        serviceNote: `${e.quantity} unit${e.quantity === 1 ? "" : "s"} · ${titleCase(e.condition)}`,
        imageUrl: photoPath(e),
      };
    }),
    total: pageData.total,
    page: pageData.page,
    totalPages: pageData.totalPages,
    counts,
  };
}

export async function getAdminEquipmentOptions() {
  const all = await getAll("/api/equipment", {}).catch(() => []);
  return { categories: categoryOptions(all) };
}

// The maintenance being done now, and the next one planned (if any)
const openMaintenance = (records) => ({
  current: records.find((m) => m.status === "in_progress"),
  upcoming: records
    .filter((m) => m.status === "scheduled")
    .sort((a, b) => new Date(a.downtime_start) - new Date(b.downtime_start))[0],
});

// [FRONTEND <-> BACKEND] GET /api/equipment/:id (+ latest maintenance record)
export async function getAdminEquipmentRecord(equipmentId) {
  const id = encodeURIComponent(equipmentId);
  const [e, maint] = await Promise.all([
    get(`/api/equipment/${id}`),
    get(`/api/equipment/${id}/maintenance?page_size=20`)
      .then(itemsOf)
      .catch(() => []),
  ]);
  const done = maint.filter((m) => m.status === "completed");
  const { current, upcoming } = openMaintenance(maint);
  return {
    id: e.id,
    recordId: shortCode("EQ", e.id),
    name: e.name,
    categoryId: e.category,
    memberRate: e.rental_rate,
    // The backend's non-member price is the surcharge price capped at the market rate
    nonMemberRate: e.market_rate ?? e.non_member_price?.rate ?? "",
    quantity: e.quantity,
    isAvailable: e.availability_status === "available",
    maintenanceStatus:
      e.maintenance_status === "under_maintenance"
        ? "maintenance"
        : "operational",
    lastServiced: done[0]?.downtime_end ? toDayKey(done[0].downtime_end) : "",
    nextServiceDue: upcoming ? toDayKey(upcoming.downtime_start) : "",
    adminNote: (current || upcoming)?.description || "",
    description: e.description || "",
    imageUrl: photoPath(e),
  };
}

const formNumber = (f, key) =>
  f.get(key) === null || f.get(key) === "" ? undefined : Number(f.get(key));

// [FRONTEND -> BACKEND] POST /api/equipment (JSON), then PUT /:id/photo when one was chosen
export async function createAdminEquipment(payload) {
  const f = payload.formData;
  // Read the photo first, so an unusable file is reported before anything is saved
  const photo = f.get("photo") ? await shrinkPhoto(f.get("photo")) : null;
  const { member, nonMember } = ratesOf(f);
  const e = await post("/api/equipment", {
    name: f.get("name"),
    category: f.get("categoryId"),
    rental_rate: member,
    ...(nonMember != null ? { market_rate: nonMember } : {}),
    quantity: formNumber(f, "quantity") ?? 1,
    availability_status:
      f.get("isAvailable") === "false" ? "unavailable" : "available",
    ...(f.get("description") ? { description: f.get("description") } : {}),
  });
  let part = "maintenance details were not saved";
  try {
    await saveMaintenance(e.id, f, e.quantity);
    part = "photo was not uploaded";
    if (photo) await uploadPhoto(e.id, photo);
  } catch (err) {
    // The record exists now: tell the form, so trying again updates it instead of adding a duplicate
    const error = new Error(
      `The equipment was added, but its ${part} (${err.message}). Save again to retry.`,
    );
    error.createdId = e.id;
    throw error;
  }
  return { id: e.id, recordId: shortCode("EQ", e.id) };
}

function ratesOf(f) {
  const member = formNumber(f, "memberRate");
  const nonMember = formNumber(f, "nonMemberRate");
  if (member != null && nonMember != null && nonMember < member)
    throw new Error("The non-member rate cannot be lower than the member rate.");
  return { member, nonMember };
}

// Brings the maintenance records in line with the form:
//   "Under maintenance" = work in progress on every unit, starting now
//   "Operational"       = any work in progress is completed
//   "Next service due"  = one planned service day
async function saveMaintenance(equipmentId, f, quantity) {
  const url = `/api/equipment/${encodeURIComponent(equipmentId)}/maintenance`;
  const { current, upcoming } = openMaintenance(
    itemsOf(await get(`${url}?page_size=100`)),
  );
  const description = f.get("adminNote") || "";
  const noteChanged = (m) => description !== (m.description || "");

  if (f.get("maintenanceStatus") === "maintenance") {
    if (current) {
      if (noteChanged(current))
        await patch(`${url}/${current.id}`, { description });
    } else if (upcoming) {
      await patch(`${url}/${upcoming.id}`, {
        status: "in_progress",
        units_affected: quantity,
        downtime_end: null,
        description,
      });
    } else {
      await post(url, {
        maintenance_type: "repair",
        units_affected: quantity,
        downtime_start: new Date(Date.now() - 60_000).toISOString(),
        status: "in_progress",
        ...(description ? { description } : {}),
      });
    }
    return;
  }

  if (current) await patch(`${url}/${current.id}`, { status: "completed" });
  const day = f.get("nextServiceDue");
  const window = day && {
    downtime_start: dayStart(day).toISOString(),
    downtime_end: dayStart(addDaysKey(day, 1)).toISOString(),
  };
  if (!upcoming) {
    if (day)
      await post(url, {
        maintenance_type: "preventive",
        ...window,
        ...(description ? { description } : {}),
      });
  } else if (!day) {
    await patch(`${url}/${upcoming.id}`, { status: "cancelled" });
  } else {
    const changes = {
      ...(day !== toDayKey(upcoming.downtime_start) ? window : {}),
      ...(noteChanged(upcoming) ? { description } : {}),
    };
    if (Object.keys(changes).length)
      await patch(`${url}/${upcoming.id}`, changes);
  }
}

// [FRONTEND -> BACKEND] PATCH /api/equipment/:id, then /quantity, /availability and /photo when changed
export async function updateAdminEquipment(payload) {
  const id = encodeURIComponent(payload.equipmentId);
  const f = payload.formData;
  const photo = f.get("photo") ? await shrinkPhoto(f.get("photo")) : null;
  const current = await get(`/api/equipment/${id}`);
  const { member, nonMember } = ratesOf(f);
  const info = {};
  if (f.get("name") && f.get("name") !== current.name)
    info.name = f.get("name");
  if (f.get("categoryId") && f.get("categoryId") !== current.category)
    info.category = f.get("categoryId");
  if ((f.get("description") || "") !== (current.description || ""))
    info.description = f.get("description");
  if (member != null && member !== current.rental_rate)
    info.rental_rate = member;
  if (
    nonMember != null &&
    nonMember !== current.market_rate
  )
    info.market_rate = nonMember;
  if (Object.keys(info).length) await patch(`/api/equipment/${id}`, info);

  const quantity = formNumber(f, "quantity");
  if (quantity != null && quantity !== current.quantity)
    await patch(`/api/equipment/${id}/quantity`, { quantity });

  const availability =
    f.get("isAvailable") === "false" ? "unavailable" : "available";
  if (availability !== current.availability_status)
    await patch(`/api/equipment/${id}/availability`, {
      availability_status: availability,
    });

  await saveMaintenance(payload.equipmentId, f, quantity ?? current.quantity);

  if (photo) await uploadPhoto(payload.equipmentId, photo);
  return getAdminEquipmentRecord(payload.equipmentId);
}

// --- Reservations ---

const toAdminReservationRow = (r) => ({
  id: r.id,
  requestCode: shortCode("RES", r.id),
  requesterName: r.user?.full_name || r.user?.login_id || "Farmer",
  membershipLabel: r.pricing_type === "member" ? "Member" : "Non-member",
  equipmentName: r.equipment?.name || "Equipment",
  startDate: toDayKey(r.start_at),
  endDate: lastDayKey(r.end_at),
  durationDays: r.billable_units,
  totalPrice: r.total_amount,
  status: r.status,
  statusLabel: STATUS_LABELS[r.status] || titleCase(r.status),
  statusNote:
    r.status === "approved" && r.auto_approved
      ? "Auto-approved (member)"
      : r.rejection_reason || r.cancellation_reason || "",
});

// [FRONTEND <-> BACKEND] GET /api/reservations (the cooperative's)
export async function getAdminReservations(filters = {}) {
  const tab = filters.status || "review";
  const status =
    tab === "review" ? "pending" : tab === "approved" ? "approved" : undefined;
  const [data, review, approved, all, recent] = await Promise.all([
    get(
      `/api/reservations${toQuery({ status, sort: "-created_at", page: filters.page || 1, page_size: 10 })}`,
    ),
    countOf("/api/reservations", { status: "pending" }).catch(() => 0),
    countOf("/api/reservations", { status: "approved" }).catch(() => 0),
    countOf("/api/reservations", {}).catch(() => 0),
    get("/api/reservations?sort=-created_at&page_size=50")
      .then((d) =>
        itemsOf(d)
          .filter((r) => r.status !== "pending")
          .slice(0, 5),
      )
      .catch(() => []),
  ]);
  const total = Number(data?.total) || 0;
  return {
    reservations: itemsOf(data).map(toAdminReservationRow),
    total,
    page: Number(data?.page) || 1,
    totalPages: Math.max(1, Math.ceil(total / (Number(data?.page_size) || 10))),
    counts: { review, approved, all },
    recent: recent.map((r) => ({
      id: r.id,
      requesterName: r.user?.full_name || "Farmer",
      equipmentName: r.equipment?.name || "Equipment",
      dateLabel: new Date(r.created_at).toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
      }),
      requestCode: shortCode("RES", r.id),
      statusLabel: STATUS_LABELS[r.status] || titleCase(r.status),
    })),
  };
}

// [FRONTEND <-> BACKEND] GET /api/reservations/:id (+ live availability for the checks)
export async function getAdminReservation(reservationId) {
  const r = await get(`/api/reservations/${encodeURIComponent(reservationId)}`);
  let cal = null;
  try {
    cal = await get(
      `/api/equipment/${encodeURIComponent(r.equipment_id)}/calendar${toQuery({ start_at: r.start_at, end_at: r.end_at })}`,
    );
  } catch {
    /* indicative only */
  }
  let requester = {
    fullName: r.user?.full_name || "Farmer",
    address: "",
    submittedAt: r.created_at,
  };
  try {
    const u = await get(`/api/admin/users/${encodeURIComponent(r.user?.id)}`);
    requester = {
      fullName: u.full_name,
      address: u.address || "",
      submittedAt: r.created_at,
    };
  } catch {
    /* name from the reservation is enough */
  }
  const queue = await get(
    "/api/reservations?status=pending&sort=created_at&page_size=50",
  )
    .then(itemsOf)
    .catch(() => []);
  const next = queue.find((x) => x.id !== r.id);
  // While pending, this reservation already holds its units, so add them back for the check
  const free =
    cal == null
      ? null
      : cal.units_available + (r.status === "pending" ? r.quantity : 0);
  const unit = r.rate_unit === "per_hour" ? "hour" : "day";
  return {
    id: r.id,
    requestCode: shortCode("RES", r.id),
    status: r.status,
    equipmentName: r.equipment?.name || "Equipment",
    equipmentRecordId: shortCode("EQ", r.equipment_id),
    availabilityNote:
      free == null
        ? ""
        : `${Math.max(0, free)} of ${cal.quantity} units free for these dates`,
    startDate: toDayKey(r.start_at),
    endDate: lastDayKey(r.end_at),
    durationDays: r.billable_units,
    rateLabel: `${r.pricing_type === "member" ? "Member" : "Non-member"} rate per ${unit}`,
    ratePerDay: r.applied_rate,
    totalPrice: r.total_amount,
    requester: {
      ...requester,
      membershipLabel: r.pricing_type === "member" ? "Member" : "Non-member",
    },
    checksTitle: "Booking checks",
    checks: [
      {
        label: "Equipment is available for these dates",
        passed: free == null ? true : free >= r.quantity,
      },
      {
        label: "Not under maintenance",
        passed: !cal || cal.units_in_maintenance < cal.quantity,
      },
      {
        label: "Dates are in the future",
        passed: new Date(r.start_at) > new Date(),
      },
    ],
    queue: { nextId: next?.id || null },
    decision:
      r.status === "pending"
        ? null
        : {
            status: r.status,
            note: r.rejection_reason || r.remarks || "",
            decidedAt: r.confirmed_at || r.updated_at,
          },
  };
}

// [FRONTEND -> BACKEND] POST /api/reservations/:id/approve | /reject
export async function decideAdminReservation(payload) {
  const id = encodeURIComponent(payload.reservationId);
  const r =
    payload.decision === "approve"
      ? await post(
          `/api/reservations/${id}/approve`,
          payload.note ? { remarks: payload.note } : {},
        )
      : await post(`/api/reservations/${id}/reject`, {
          reason: payload.note || "Not approved",
        });
  const next = (
    await get("/api/reservations?status=pending&sort=created_at&page_size=5")
      .then(itemsOf)
      .catch(() => [])
  ).find((x) => x.id !== payload.reservationId);
  return { status: r?.status, nextId: next?.id || null };
}

// --- Pool requests ---

// [FRONTEND <-> BACKEND] GET /api/pools/requests?status=
export async function getAdminPoolRequests(filters = {}) {
  const all = itemsOf(await get("/api/pools/requests"));
  const counts = { pending: 0, accepted: 0, rejected: 0 };
  all.forEach((r) => {
    if (r.status in counts) counts[r.status] += 1;
  });
  const list = all.filter(
    (r) => !filters.status || r.status === filters.status,
  );
  return {
    requests: list.map((r) => ({
      id: r.id,
      type: r.request_type,
      typeLabel: r.request_type === "new_pool" ? "New pool" : "Add product",
      status: r.status,
      statusLabel: titleCase(r.status),
      title: r.proposed_name || "Requested product",
      submittedAt: r.created_at,
      requestedBy: r.user?.full_name || r.user?.login_id || "Member",
      membershipLabel: "Member",
      details: [
        r.proposed_unit && { label: "Unit", value: r.proposed_unit },
        r.requested_quantity != null && {
          label: "Quantity",
          value: String(r.requested_quantity),
        },
        r.notes && { label: "Notes", value: r.notes },
        r.review_remarks && { label: "Review note", value: r.review_remarks },
      ].filter(Boolean),
    })),
    total: list.length,
    counts,
  };
}

// [FRONTEND -> BACKEND] POST /api/pools/requests/:id/reject { reason }
// Accepting creates a pool, which needs terms this screen does not collect yet
// (deadline, minimum order, bulk unit price): pass them as payload.pool to accept.
export async function decideAdminPoolRequest(payload) {
  const id = encodeURIComponent(payload.requestId);
  if (payload.decision === "accept") {
    if (!payload.pool)
      throw new Error(
        "Accepting needs the pool terms (deadline, minimum order, price). Create the pool with those terms first.",
      );
    const r = await post(`/api/pools/requests/${id}/accept`, {
      pool: payload.pool,
    });
    return { status: r?.status || "accepted" };
  }
  const r = await post(`/api/pools/requests/${id}/reject`, {
    reason: payload.note || "Not approved",
  });
  return { status: r?.status || "rejected" };
}

// --- Monitoring and reports (computed from the services' own data) ---

const POOL_STEPS = ["open", "closed", "received", "distributed", "completed"];

export async function getAdminMonitoring(filters = {}) {
  const period = periodOf(filters.period);
  const [util, equipment, pools] = await Promise.all([
    utilization(period.days).catch(() => ({
      percent: 0,
      changePercent: 0,
      items: [],
    })),
    getAll("/api/equipment", {}).catch(() => []),
    getAll("/api/pools", { sort: "-created_at" }, 3).catch(() => []),
  ]);
  const totalUnits = equipment.reduce((s, e) => s + e.quantity, 0);
  const maintenance = equipment
    .filter((e) => e.maintenance_status === "under_maintenance")
    .reduce((s, e) => s + e.quantity, 0);
  const active = pools.filter((p) => ["open", "closed"].includes(p.status));
  const pageData = paginate(active.length ? active : pools, filters.page, 5);
  return {
    periods: PERIODS.map(({ key, label }) => ({ key, label })),
    period: period.key,
    utilization: util,
    availability: {
      totalUnits,
      available: Math.max(0, totalUnits - maintenance),
      rented: 0,
      maintenance,
    },
    pools: {
      activeCount: active.length,
      total: pageData.total,
      page: pageData.page,
      totalPages: pageData.totalPages,
      items: pageData.rows.map((p) => {
        const target = p.target_quantity ?? p.min_order_quantity;
        const reached = POOL_STEPS.indexOf(p.status);
        return {
          id: p.id,
          name: p.product?.name,
          orderCode: shortCode("POOL", p.id),
          statusLabel: titleCase(p.status),
          quantityLabel:
            `${p.accumulated_quantity} / ${target} ${p.product?.unit || ""}`.trim(),
          quantityNote: p.threshold_reached
            ? "Minimum reached"
            : `${p.remaining_to_minimum} to minimum`,
          timelineLabel: new Date(p.deadline_at).toLocaleDateString("en-PH", {
            month: "short",
            day: "numeric",
          }),
          timelineNote: p.status === "open" ? "Closes" : "Deadline",
          steps: ["Open", "Closed", "Received", "Distributed", "Completed"].map(
            (label, i) => ({
              label,
              done: reached >= i,
            }),
          ),
        };
      }),
    },
  };
}

export async function getAdminReports(filters = {}) {
  const period = periodOf(filters.period);
  const from = new Date(Date.now() - period.days * 86_400_000);
  const [util, reservations, pools, members] = await Promise.all([
    utilization(period.days).catch(() => ({
      percent: 0,
      changePercent: 0,
      items: [],
    })),
    getAll("/api/reservations", {
      from: from.toISOString(),
      to: new Date().toISOString(),
    }).catch(() => []),
    getAll("/api/pools", {}, 3).catch(() => []),
    countOf("/api/admin/users", { status: "verified" }).catch(() => 0),
  ]);
  const counted = reservations.filter((r) =>
    ["approved", "completed"].includes(r.status),
  );
  const revenue = round2(counted.reduce((s, r) => s + (r.amount_paid || 0), 0));
  const billed = round2(counted.reduce((s, r) => s + (r.total_amount || 0), 0));
  const months = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    months.push({
      label: d.toLocaleDateString("en-PH", { month: "short" }),
      percent: 0,
    });
  }
  months[months.length - 1].percent = util.percent;
  return {
    periods: PERIODS.map(({ key, label }) => ({ key, label })),
    period: period.key,
    cards: [
      {
        key: "revenue",
        label: "Payments recorded",
        value: revenue,
        format: "peso",
        change: null,
        changeUnit: "",
        changeLabel: "",
      },
      {
        key: "reservations",
        label: "Reservations",
        value: counted.length,
        format: "number",
        change: null,
        changeUnit: "",
        changeLabel: "",
      },
      {
        key: "pools",
        label: "Pools",
        value: pools.length,
        format: "number",
        change: null,
        changeUnit: "",
        changeLabel: "",
      },
      {
        key: "farmers",
        label: "Verified farmers",
        value: members,
        format: "number",
        change: null,
        changeUnit: "",
        changeLabel: "",
      },
    ],
    utilization: {
      percent: util.percent,
      subtitle: `${period.label}, booked vs. available unit-hours`,
      months,
    },
    operations: {
      caption: period.label,
      rows: [
        { label: "Amount billed", value: billed },
        { label: "Outstanding balance", value: round2(billed - revenue) },
        {
          label: "Pending reservations",
          value: reservations.filter((r) => r.status === "pending").length,
        },
        {
          label: "Open pools",
          value: pools.filter((p) => p.status === "open").length,
        },
      ],
    },
    updatedAt: new Date().toISOString(),
  };
}

// The backend has no report file yet, so the same numbers are exported as CSV
export async function downloadAdminReport(filters = {}) {
  const r = await getAdminReports(filters);
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    ["Section", "Item", "Value"],
    ...r.cards.map((c) => ["Summary", c.label, c.value]),
    ["Utilization", "Overall %", r.utilization.percent],
    ...r.operations.rows.map((x) => ["Operations", x.label, x.value]),
  ].map((row) => row.map(esc).join(","));
  return {
    blob: new Blob([lines.join("\n")], { type: "text/csv" }),
    filename: `sakasync-report-${r.period}-${toDayKey(new Date())}.csv`,
  };
}

// [FRONTEND <-> BACKEND] GET /api/admin/audit-logs (read-only)
export async function getAdminAuditLog(filters = {}) {
  const all = await getAll("/api/admin/audit-logs", {}, 5);
  const list = all
    .filter(
      (x) =>
        !filters.type ||
        x.record_type === filters.type ||
        x.service?.startsWith(filters.type),
    )
    .filter((x) => !filters.date || toDayKey(x.created_at) === filters.date)
    .filter((x) => !filters.adminId || x.actor_user_id === filters.adminId)
    .filter((x) =>
      matchesText(filters.search, x.action, x.record_type, x.record_id),
    );
  const pageData = paginate(list, filters.page, 15);
  const admins = [
    ...new Set(
      all
        .filter((x) => x.actor_role === "coop_admin")
        .map((x) => x.actor_user_id),
    ),
  ];
  return {
    entries: pageData.rows.map((x) => ({
      id: x.id,
      type: x.record_type,
      occurredAt: x.created_at,
      action: titleCase(String(x.action || "").replace(/\./g, " ")),
      recordCode: x.record_id
        ? shortCode(
            String(x.record_type || "REC")
              .slice(0, 3)
              .toUpperCase(),
            x.record_id,
          )
        : "",
      recordName: titleCase(x.record_type),
      details: x.details ? JSON.stringify(x.details) : x.outcome || "",
      adminName:
        x.actor_user_id === currentUser()?.user_id
          ? "You"
          : titleCase(x.actor_role || "system"),
      adminRole: titleCase(x.actor_role || "system"),
    })),
    total: pageData.total,
    page: pageData.page,
    totalPages: pageData.totalPages,
    administrators: admins.map((id) => ({
      id,
      name: id === currentUser()?.user_id ? "You" : shortCode("ADM", id),
    })),
    dateLabel: filters.date || "",
  };
}

// ---------- Announcements (admin) ----------

// [FRONTEND <-> BACKEND] GET /api/notifications/announcements (the admin's cooperative, newest first)
export async function getAdminAnnouncements() {
  const data = await get("/api/notifications/announcements?page_size=50");
  return {
    announcements: itemsOf(data).map((a) => ({
      id: a.id,
      title: a.title,
      message: a.message,
      smsText: a.sms_text,
      audience: a.audience,
      recipientCount: a.recipient_count,
      smsCount: a.sms_count,
      createdAt: a.created_at,
    })),
  };
}

// [FRONTEND -> BACKEND] POST /api/notifications/announcements
// payload: { title, message, audience: "members" | "area", sendSms, smsMessage? }
export async function sendAdminAnnouncement(payload) {
  const body = {
    title: payload.title,
    message: payload.message,
    audience: payload.audience,
    send_sms: Boolean(payload.sendSms),
  };
  if (payload.sendSms && payload.smsMessage?.trim())
    body.sms_message = payload.smsMessage.trim();
  const a = await post("/api/notifications/announcements", body);
  return {
    id: a.id,
    recipientCount: a.recipient_count,
    smsCount: a.sms_count,
  };
}
