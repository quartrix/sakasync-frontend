// URL of the api-gateway (set VITE_API_URL in .env, no trailing /api).
// Production must be an https:// URL.
const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem("token");
  const isFormData = options.body instanceof FormData;

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    // Free-tier hosts often return 502/503/504 while a sleeping service wakes up
    const waking = [502, 503, 504].includes(response.status);
    throw new Error(
      data?.message ||
        (waking
          ? "The server is waking up. Please try again in a few seconds."
          : "Something went wrong. Please try again."),
    );
  }

  return data;
}

// ---------- Auth ----------

// [FRONTEND -> BACKEND] POST /api/auth/login  { role, identifier, password, rememberId }
// [BACKEND -> FRONTEND] { token, user: { id, role: "farmer" | "admin" } }
export async function loginUser(payload) {
  const data = await apiRequest("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      role: payload.role,
      identifier: payload.identifier,
      password: payload.password,
      rememberId: payload.rememberId,
    }),
  });
  if (data?.token) localStorage.setItem("token", data.token);
  return data;
}

// [FRONTEND -> BACKEND] POST /api/auth/register (multipart: fullName, password, birthYear,
//   sex, contactNumber, address, idDocument, selfiePhoto)
// [BACKEND -> FRONTEND] { age, farmerId, kycStatus }  (age computed by backend)
export async function registerFarmer(payload) {
  return apiRequest("/api/auth/register", {
    method: "POST",
    body: payload.formData, // apiRequest skips Content-Type for FormData
  });
}

// [FRONTEND -> BACKEND] POST /api/auth/reset-password  { role, identifier, contactNumber }
// [BACKEND -> FRONTEND] OTP is sent by the backend via SMS (Semaphore)
export async function requestPasswordReset(payload) {
  return apiRequest("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({
      role: payload.role,
      identifier: payload.identifier,
      contactNumber: payload.contactNumber,
    }),
  });
}

// [FRONTEND -> BACKEND] POST /api/auth/verify-reset-code  { role, identifier, contactNumber, code }
// [BACKEND -> FRONTEND] optionally { resetToken }
export async function verifyResetCode(payload) {
  return apiRequest("/api/auth/verify-reset-code", {
    method: "POST",
    body: JSON.stringify({
      role: payload.role,
      identifier: payload.identifier,
      contactNumber: payload.contactNumber,
      code: payload.code,
    }),
  });
}

// [FRONTEND -> BACKEND] POST /api/auth/complete-reset
//   { role, identifier, contactNumber, code, resetToken, newPassword }
export async function completePasswordReset(payload) {
  return apiRequest("/api/auth/complete-reset", {
    method: "POST",
    body: JSON.stringify({
      role: payload.role,
      identifier: payload.identifier,
      contactNumber: payload.contactNumber,
      code: payload.code,
      resetToken: payload.resetToken,
      newPassword: payload.newPassword,
    }),
  });
}

// [FRONTEND -> BACKEND] POST /api/auth/logout
// Always clear the local token, even if the request fails
export async function logoutUser() {
  try {
    return await apiRequest("/api/auth/logout", { method: "POST" });
  } finally {
    localStorage.removeItem("token");
  }
}

// ---------- Farmer profile ----------

// [FRONTEND <-> BACKEND] GET /api/farmer/profile
// [BACKEND -> FRONTEND] { fullName, farmerId, membershipStatus, address, contactNumber, age, birthYear }
// PROVISIONAL path: confirm with backend teammate (/api/farmer/profile vs /api/auth/me)
export async function getFarmerProfile() {
  return apiRequest("/api/farmer/profile", { method: "GET" });
}

// [FRONTEND -> BACKEND] PATCH /api/farmer/profile  { address } | { contactNumber } | { birthYear }
// [BACKEND -> FRONTEND] updated profile (age is recomputed by backend if birthYear changed)
export async function updateFarmerAccount(updates) {
  return apiRequest("/api/farmer/profile", {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
}

// ---------- Updates / Reserved ----------

// [FRONTEND <-> BACKEND] GET /api/farmer/updates
// [BACKEND -> FRONTEND] { notifications: [{ id, title, message, isRead, createdAt }] }
// PROVISIONAL endpoint: confirm with backend teammate
export async function getFarmerNotifications() {
  return apiRequest("/api/farmer/updates", { method: "GET" });
}

// [FRONTEND <-> BACKEND] GET /api/farmer/reservations
// [BACKEND -> FRONTEND] { reservations: [{ id, equipmentName, reservationDate,
//   cooperativeName, location, imageUrl }] }
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getFarmerReservations() {
  return apiRequest("/api/farmer/reservations", { method: "GET" });
}

// ---------- Explore: equipment ----------

// Builds "?a=1&b=2", skipping empty values
const toQuery = (filters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== "" && value != null) params.set(key, value);
  });
  const text = params.toString();
  return text ? `?${text}` : "";
};

// [FRONTEND <-> BACKEND] GET /api/equipment/explore?category=&quantity=&location=&startDate=&endDate=
// [BACKEND -> FRONTEND] { categories, popular, sections }  (the backend applies the filters)
// PROVISIONAL endpoint and filter names: confirm with backend teammate
export async function getEquipmentExplore(filters) {
  return apiRequest(`/api/equipment/explore${toQuery(filters)}`, {
    method: "GET",
  });
}

// [FRONTEND <-> BACKEND] GET /api/equipment/:id
// [BACKEND -> FRONTEND] { id, name, subtitle, location, availableQuantity, pricePerDay,
//   organizerName, organizerLocation, about, imageUrls, isFavorite, unavailableDates }
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getEquipmentDetail(equipmentId) {
  return apiRequest(`/api/equipment/${encodeURIComponent(equipmentId)}`, {
    method: "GET",
  });
}

// [FRONTEND -> BACKEND] POST /api/reservations/quote  { equipmentId, startDate, endDate, quantity }
// [BACKEND -> FRONTEND] { days, totalPrice, breakdown: [{ label, amount }] }
// Price and day count are computed by the backend only.
export async function getReservationQuote(payload) {
  return apiRequest("/api/reservations/quote", {
    method: "POST",
    body: JSON.stringify({
      equipmentId: payload.equipmentId,
      startDate: payload.startDate,
      endDate: payload.endDate,
      quantity: payload.quantity,
    }),
  });
}

// [FRONTEND -> BACKEND] POST /api/reservations
//   { equipmentId, startDate, endDate, quantity, paymentMethod: "cash" | "ewallet" }
// [BACKEND -> FRONTEND] { id, status }
export async function createReservation(payload) {
  return apiRequest("/api/reservations", {
    method: "POST",
    body: JSON.stringify({
      equipmentId: payload.equipmentId,
      startDate: payload.startDate,
      endDate: payload.endDate,
      quantity: payload.quantity,
      paymentMethod: payload.paymentMethod,
    }),
  });
}

// ---------- Explore: bulk pools ----------

// [FRONTEND <-> BACKEND] GET /api/pools/explore?category=&quantity=&location=
// [BACKEND -> FRONTEND] { open: [...], recommended: [...] }  (the backend applies the filters)
// PROVISIONAL endpoint and filter names: confirm with backend teammate
export async function getPoolsExplore(filters) {
  return apiRequest(`/api/pools/explore${toQuery(filters)}`, { method: "GET" });
}

// [FRONTEND <-> BACKEND] GET /api/pools/:id
// [BACKEND -> FRONTEND] { id, name, unit, unitLabel, pricePerUnit, closesAt, currentQuantity,
//   targetQuantity, percent, remainingQuantity, minOrder, orderStep, maxOrder,
//   organizerName, organizerLocation, imageUrl, isOpen }
export async function getPoolDetail(poolId) {
  return apiRequest(`/api/pools/${encodeURIComponent(poolId)}`, {
    method: "GET",
  });
}

// [FRONTEND -> BACKEND] POST /api/pools/quote  { poolId, quantity }
// [BACKEND -> FRONTEND] { totalPrice }  (computed by the backend only)
export async function getPoolQuote(payload) {
  return apiRequest("/api/pools/quote", {
    method: "POST",
    body: JSON.stringify({
      poolId: payload.poolId,
      quantity: payload.quantity,
    }),
  });
}

// [FRONTEND -> BACKEND] POST /api/pools/join  { poolId, quantity }
// [BACKEND -> FRONTEND] { id, status, totalPrice, pool: { currentQuantity, targetQuantity, percent } }
export async function joinPool(payload) {
  return apiRequest("/api/pools/join", {
    method: "POST",
    body: JSON.stringify({
      poolId: payload.poolId,
      quantity: payload.quantity,
    }),
  });
}

// [FRONTEND <-> BACKEND] GET /api/pools/request-options
// [BACKEND -> FRONTEND] { canRequestPool }  (decided by the backend: members only)
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getPoolRequestOptions() {
  return apiRequest("/api/pools/request-options", { method: "GET" });
}

// [FRONTEND -> BACKEND] POST /api/pools/requests  { name }
// [BACKEND -> FRONTEND] { id, status }  (members only; saved as pending for the admin)
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function createPoolRequest(payload) {
  return apiRequest("/api/pools/requests", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// [FRONTEND <-> BACKEND] GET /api/search/suggestions
// [BACKEND -> FRONTEND] { equipment: [{ id, name }], pools: [{ id, name, unit }] }
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getSearchSuggestions() {
  return apiRequest("/api/search/suggestions", { method: "GET" });
}

// [FRONTEND <-> BACKEND] GET /api/admin/summary
// [BACKEND -> FRONTEND] { adminName, badges: { farmers, reservations, pools } }
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getAdminSummary() {
  return apiRequest("/api/admin/summary", { method: "GET" });
}

// [FRONTEND <-> BACKEND] GET /api/admin/overview
// [BACKEND -> FRONTEND] { utilization: { percent, changePercent, items: [{ id, name, percent }] },
//   attention: { total, items: [{ key, label, count }] },
//   activePool: { id, name, unit, currentQuantity, targetQuantity, percent, closesAt } | null }
// All percentages and counts are computed by the backend.
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getAdminOverview() {
  return apiRequest("/api/admin/overview", { method: "GET" });
}

// [FRONTEND <-> BACKEND] GET /api/admin/farmers?status=&search=&sort=&page=
// [BACKEND -> FRONTEND] { farmers: [{ id, fullName, registryId, registryResult, registryMatch,
//   submittedAt }], total, page, totalPages, counts: { pending, approved, rejected } }
// KYC matching, search, sorting, paging and counts are done by the backend.
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getAdminFarmers(filters) {
  return apiRequest(`/api/admin/farmers${toQuery(filters)}`, { method: "GET" });
}

// [FRONTEND <-> BACKEND] GET /api/admin/farmers/:id
// [BACKEND -> FRONTEND] { id, fullName, applicationId, address, submittedAt, status,
//   registryCheck: { matched, title, message, checkedAt },
//   fields: [{ key, label, submitted, registry, matched, matchLabel }],
//   idDocumentUrl, selfieUrl, queue: { position, total, nextId },
//   decision: { status, note, decidedAt } }
// The registry match is computed by the backend.
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getAdminFarmer(farmerId) {
  return apiRequest(`/api/admin/farmers/${encodeURIComponent(farmerId)}`, {
    method: "GET",
  });
}

// [FRONTEND -> BACKEND] POST /api/admin/farmers/:id/decision  { decision: "approve" | "reject", note }
// [BACKEND -> FRONTEND] { status, nextId }
// (backend saves the decision, updates KYC status, and sends the SMS through notification-service)
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function decideAdminFarmer(payload) {
  return apiRequest(
    `/api/admin/farmers/${encodeURIComponent(payload.farmerId)}/decision`,
    {
      method: "POST",
      body: JSON.stringify({
        decision: payload.decision,
        note: payload.note,
      }),
    },
  );
}

// [FRONTEND <-> BACKEND] GET /api/admin/equipment?status=&search=&page=
// [BACKEND -> FRONTEND] { items: [{ id, name, recordId, status, statusLabel, memberRate,
//   serviceNote, imageUrl }], total, page, totalPages,
//   counts: { available, rented, maintenance, total } }
// Status, counts, search and paging are computed by the backend.
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getAdminEquipment(filters) {
  return apiRequest(`/api/admin/equipment${toQuery(filters)}`, {
    method: "GET",
  });
}

// [FRONTEND <-> BACKEND] GET /api/admin/equipment/options
// [BACKEND -> FRONTEND] { categories: [{ id, name }] }
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getAdminEquipmentOptions() {
  return apiRequest("/api/admin/equipment/options", { method: "GET" });
}

// [FRONTEND <-> BACKEND] GET /api/admin/equipment/:id
// [BACKEND -> FRONTEND] { id, recordId, name, categoryId, memberRate, nonMemberRate, quantity,
//   isAvailable, maintenanceStatus, lastServiced, nextServiceDue, adminNote, description, imageUrl }
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getAdminEquipmentRecord(equipmentId) {
  return apiRequest(`/api/admin/equipment/${encodeURIComponent(equipmentId)}`, {
    method: "GET",
  });
}

// [FRONTEND -> BACKEND] POST /api/admin/equipment (multipart: name, categoryId, memberRate,
//   nonMemberRate, quantity, isAvailable, maintenanceStatus, lastServiced, nextServiceDue,
//   adminNote, description, photo)
// [BACKEND -> FRONTEND] { id, recordId }  (backend generates the record ID and writes the audit log)
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function createAdminEquipment(payload) {
  return apiRequest("/api/admin/equipment", {
    method: "POST",
    body: payload.formData, // apiRequest skips Content-Type for FormData
  });
}

// [FRONTEND -> BACKEND] PATCH /api/admin/equipment/:id (multipart, same fields as create)
// [BACKEND -> FRONTEND] updated record  (backend writes the audit log)
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function updateAdminEquipment(payload) {
  return apiRequest(
    `/api/admin/equipment/${encodeURIComponent(payload.equipmentId)}`,
    {
      method: "PATCH",
      body: payload.formData,
    },
  );
}

// [FRONTEND <-> BACKEND] GET /api/admin/reservations?status=&page=
// [BACKEND -> FRONTEND] { reservations: [{ id, requestCode, requesterName, membershipLabel,
//   equipmentName, startDate, endDate, durationDays, totalPrice, status, statusLabel,
//   statusNote }], total, page, totalPages, counts: { review, approved, all },
//   recent: [{ id, requesterName, equipmentName, dateLabel, requestCode, statusLabel }] }
// Auto-approval, conflict checks, totals and counts are done by the backend.
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getAdminReservations(filters) {
  return apiRequest(`/api/admin/reservations${toQuery(filters)}`, {
    method: "GET",
  });
}

// [FRONTEND <-> BACKEND] GET /api/admin/reservations/:id
// [BACKEND -> FRONTEND] { id, requestCode, status, equipmentName, equipmentRecordId,
//   availabilityNote, startDate, endDate, durationDays, rateLabel, ratePerDay, totalPrice,
//   requester: { fullName, membershipLabel, address, submittedAt },
//   checksTitle, checks: [{ label, passed }], queue: { nextId },
//   decision: { status, note, decidedAt } }
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getAdminReservation(reservationId) {
  return apiRequest(
    `/api/admin/reservations/${encodeURIComponent(reservationId)}`,
    {
      method: "GET",
    },
  );
}

// [FRONTEND -> BACKEND] POST /api/admin/reservations/:id/decision  { decision: "approve" | "reject", note }
// [BACKEND -> FRONTEND] { status, nextId }
// (backend re-checks availability, writes the audit log, and publishes the event so
//  notification-service sends the SMS)
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function decideAdminReservation(payload) {
  return apiRequest(
    `/api/admin/reservations/${encodeURIComponent(payload.reservationId)}/decision`,
    {
      method: "POST",
      body: JSON.stringify({
        decision: payload.decision,
        note: payload.note,
      }),
    },
  );
}

// [FRONTEND <-> BACKEND] GET /api/admin/pool-requests?status=&all=
// [BACKEND -> FRONTEND] { requests: [{ id, type, typeLabel, status, statusLabel, title,
//   submittedAt, requestedBy, membershipLabel, details: [{ label, value }] }], total,
//   counts: { pending, accepted, rejected } }
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getAdminPoolRequests(filters) {
  return apiRequest(`/api/admin/pool-requests${toQuery(filters)}`, {
    method: "GET",
  });
}

// [FRONTEND -> BACKEND] POST /api/admin/pool-requests/:id/decision  { decision: "accept" | "reject", note }
// [BACKEND -> FRONTEND] { status }
// (backend creates the pool or adds the product, writes the audit log, notifies the member)
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function decideAdminPoolRequest(payload) {
  return apiRequest(
    `/api/admin/pool-requests/${encodeURIComponent(payload.requestId)}/decision`,
    {
      method: "POST",
      body: JSON.stringify({
        decision: payload.decision,
        note: payload.note,
      }),
    },
  );
}

// [FRONTEND <-> BACKEND] GET /api/admin/monitoring?period=&page=
// [BACKEND -> FRONTEND] { periods: [{ key, label }], period,
//   utilization: { percent, changePercent, items: [{ id, name, percent }] },
//   availability: { totalUnits, available, rented, maintenance },
//   pools: { activeCount, total, page, totalPages, items: [{ id, name, orderCode, statusLabel,
//     quantityLabel, quantityNote, timelineLabel, timelineNote, steps: [{ label, done }] }] } }
// All numbers and labels are computed by the backend.
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getAdminMonitoring(filters) {
  return apiRequest(`/api/admin/monitoring${toQuery(filters)}`, {
    method: "GET",
  });
}

// [FRONTEND <-> BACKEND] GET /api/admin/reports?period=
// [BACKEND -> FRONTEND] { periods: [{ key, label }], period,
//   cards: [{ key, label, value, format, change, changeUnit, changeLabel }],
//   utilization: { percent, subtitle, months: [{ label, percent }] },
//   operations: { caption, rows: [{ label, value }] }, updatedAt }
// Revenue, counts and every percentage are computed by the backend.
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getAdminReports(filters) {
  return apiRequest(`/api/admin/reports${toQuery(filters)}`, { method: "GET" });
}

// [FRONTEND <-> BACKEND] GET /api/admin/reports/download?period=
// [BACKEND -> FRONTEND] The report file (the backend picks the format and file name)
// Not JSON, so this reads the response as a file instead of using apiRequest.
// PROVISIONAL endpoint: confirm with backend teammate
export async function downloadAdminReport(filters) {
  const token = localStorage.getItem("token");

  const response = await fetch(
    `${API_BASE_URL}/api/admin/reports/download${toQuery(filters)}`,
    {
      method: "GET",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
  );

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.message || "Could not download the report.");
  }

  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") || "";
  const match = /filename="?([^";]+)"?/i.exec(disposition);

  return { blob, filename: match ? match[1] : "sakasync-report" };
}

// [FRONTEND <-> BACKEND] GET /api/admin/audit-log?type=&date=&adminId=&search=&page=
// [BACKEND -> FRONTEND] { entries: [{ id, type, occurredAt, action, recordCode, recordName,
//   details, adminName, adminRole }], total, page, totalPages,
//   administrators: [{ id, name }], dateLabel }
// Read-only. The backend writes every entry; the frontend never does.
// PROVISIONAL endpoint and fields: confirm with backend teammate
export async function getAdminAuditLog(filters) {
  return apiRequest(`/api/admin/audit-log${toQuery(filters)}`, {
    method: "GET",
  });
}
