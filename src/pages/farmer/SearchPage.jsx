import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import CalendarView from "../../components/CalendarView";
import { CloseIcon, SearchIcon } from "../../components/Icons";
import { LoadingState, ErrorState } from "../../components/PageStates";
import { formatRange, todayKey } from "../../utils/format";

// Sample suggestions shown ONLY when VITE_USE_SAMPLE_DATA=true
const SAMPLE_SUGGESTIONS = {
  equipment: [
    { id: "c1", name: "Tractors" },
    { id: "c2", name: "Harvesters" },
    { id: "c3", name: "Water pumps" },
  ],
  pools: [
    { id: "p1", name: "Fertilizers", unit: "kg" },
    { id: "p2", name: "Rice seed", unit: "kg" },
    { id: "p3", name: "Corn seed", unit: "kg" },
  ],
};

const EMPTY_SUGGESTIONS = { equipment: [], pools: [] };

const TABS = [
  { key: "equipment", label: "Equipment reservation" },
  { key: "pools", label: "Bulk inputs" },
];

const CARD_CLASS =
  "rounded-2xl border border-neutral-100 bg-white shadow-[0_2px_10px_rgba(0,0,0,0.08)]";

// Plus / minus counter. Display only; 0 means "no preference".
function Stepper({ value, onChange, label }) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => onChange(Math.max(0, value - 1))}
        disabled={value <= 0}
        aria-label={`Decrease ${label}`}
        className="flex h-7 w-7 items-center justify-center rounded-full border border-neutral-300 text-sm disabled:border-neutral-200 disabled:text-neutral-300 disabled:cursor-not-allowed cursor-pointer"
      >
        &minus;
      </button>
      <span className="min-w-4 text-center text-sm tabular-nums">{value}</span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        aria-label={`Increase ${label}`}
        className="flex h-7 w-7 items-center justify-center rounded-full border border-neutral-300 text-sm cursor-pointer"
      >
        +
      </button>
    </div>
  );
}

export default function SearchPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getSearchSuggestions)
  onLoadSuggestions,
}) {
  const navigate = useNavigate();

  // [BACKEND -> FRONTEND] Suggested categories returned by the backend
  const [suggestions, setSuggestions] = useState(
    USE_SAMPLE_DATA ? SAMPLE_SUGGESTIONS : EMPTY_SUGGESTIONS,
  );
  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadSuggestions) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // What the farmer is choosing (collected only; the backend does the searching)
  const [tab, setTab] = useState("equipment");
  const [categoryQuery, setCategoryQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [quantity, setQuantity] = useState(0);
  const [location, setLocation] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showCalendar, setShowCalendar] = useState(false);

  // [FRONTEND <-> BACKEND] Fetch suggested categories
  useEffect(() => {
    if (!onLoadSuggestions || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const loadSuggestions = async () => {
      try {
        setIsLoading(true);
        setError("");

        const data = await onLoadSuggestions();

        if (!cancelled) {
          // [BACKEND -> FRONTEND]
          // Expected: { equipment: [{ id, name }], pools: [{ id, name, unit }] }
          // PROVISIONAL: confirm field names with backend teammate.
          setSuggestions({ ...EMPTY_SUGGESTIONS, ...data });
        }
      } catch (err) {
        if (!cancelled) setError(err?.message || "Failed to load categories.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadSuggestions();

    return () => {
      cancelled = true;
    };
  }, [onLoadSuggestions, reloadKey]);

  const isEquipment = tab === "equipment";

  // Display-only search over the category names already loaded
  const query = categoryQuery.trim().toLowerCase();
  const list = (isEquipment ? suggestions.equipment : suggestions.pools) || [];
  const visible = list.filter(
    (c) => !query || c.name?.toLowerCase().includes(query),
  );
  const selected = list.find((c) => c.id === selectedId);

  const handleTabChange = (nextTab) => {
    if (nextTab === tab) return;
    setTab(nextTab);
    // The two tabs have different category lists
    setSelectedId("");
    setQuantity(0);
    setShowCalendar(false);
  };

  const handleSelect = (id) => {
    setSelectedId((current) => (current === id ? "" : id));
    setQuantity(0);
  };

  // Display only; the backend checks real availability when searching
  const isDisabledDay = (key) => key < todayKey();

  const handleDayClick = (key) => {
    if (isDisabledDay(key)) return;
    if (!startDate || endDate || key < startDate) {
      setStartDate(key);
      setEndDate("");
      return;
    }
    if (key === startDate) return;
    setEndDate(key);
  };

  const handleClearAll = () => {
    setCategoryQuery("");
    setSelectedId("");
    setQuantity(0);
    setLocation("");
    setStartDate("");
    setEndDate("");
    setShowCalendar(false);
  };

  const handleClose = () => navigate("/farmer/equipment");

  const handleSearch = () => {
    // [FRONTEND -> BACKEND] The Explore page sends these as query filters:
    // GET /api/equipment/explore?category=&quantity=&location=&startDate=&endDate=
    // GET /api/pools/explore?category=&quantity=&location=
    // PROVISIONAL: confirm filter names with backend teammate. The backend does the matching.
    const params = new URLSearchParams({
      tab: isEquipment ? "equipment" : "pools",
    });
    if (selectedId) params.set("category", selectedId);
    if (quantity > 0) params.set("quantity", String(quantity));
    if (location.trim()) params.set("location", location.trim());
    if (isEquipment && startDate) {
      params.set("startDate", startDate);
      params.set("endDate", endDate || startDate);
    }

    navigate(`/farmer/equipment?${params.toString()}`);
  };

  const dateLabel = startDate ? formatRange(startDate, endDate) : "Add dates";

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-80px)] w-full max-w-md flex-col bg-white px-5 pt-5 md:max-w-2xl md:bg-transparent md:pt-8">
      {/* Close + Tabs */}
      <div className="mb-6 flex items-center gap-3">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close search"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f4f4f2] text-neutral-800 hover:bg-[#e8e8e5] active:scale-95 transition cursor-pointer"
        >
          <CloseIcon className="h-4.5 w-4.5" />
        </button>

        <div className="flex flex-1 items-end" role="tablist">
          {TABS.map((item) => {
            const isActive = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(item.key)}
                className={`flex-1 whitespace-nowrap border-b pb-1.5 text-center text-xs transition cursor-pointer ${
                  isActive
                    ? "border-neutral-900 font-semibold text-neutral-900"
                    : "border-transparent font-medium text-neutral-500 hover:text-neutral-800"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}
      <SampleBanner className="mb-3" />

      {isLoading && <LoadingState message="Loading categories..." />}

      {!isLoading && error && (
        <ErrorState
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      )}

      {!isLoading && !error && (
        <>
          <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[#080808]">
            Categories
          </h1>

          {/* Search categories */}
          <div className={`relative mt-4 ${CARD_CLASS}`}>
            <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-neutral-700" />
            <input
              type="search"
              value={categoryQuery}
              onChange={(e) => setCategoryQuery(e.target.value)}
              placeholder="Search categories"
              aria-label="Search categories"
              className="h-12 w-full rounded-2xl bg-transparent pl-11 pr-4 text-base text-neutral-900 placeholder:text-neutral-600 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20"
            />
          </div>

          {/* Suggested */}
          <p className="mb-3 mt-6 text-sm text-neutral-600">Suggested</p>

          {visible.length === 0 ? (
            <p className="rounded-2xl bg-[#f4f4f2] px-4 py-3 text-xs text-neutral-500">
              {query
                ? "No categories match your search."
                : "No categories yet."}
            </p>
          ) : (
            <div
              className={`divide-y divide-neutral-100 ${CARD_CLASS}`}
              role="radiogroup"
              aria-label="Category"
            >
              {visible.map((category) => {
                const isSelected = selectedId === category.id;
                return (
                  <div key={category.id}>
                    <div className="flex items-center justify-between gap-3 px-4 py-4">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => handleSelect(category.id)}
                        className={`flex-1 text-left text-sm cursor-pointer ${
                          isSelected
                            ? "font-semibold text-neutral-900"
                            : "text-neutral-800"
                        }`}
                      >
                        {category.name}
                      </button>

                      {/* Equipment: units needed, shown on the same row */}
                      {isEquipment && isSelected && (
                        <Stepper
                          value={quantity}
                          onChange={setQuantity}
                          label="quantity"
                        />
                      )}
                    </div>

                    {/* Bulk inputs: quantity in the pool's unit, shown below */}
                    {!isEquipment && isSelected && (
                      <div className="flex items-center justify-between gap-3 border-t border-neutral-100 px-4 py-4">
                        <span className="text-sm text-neutral-700">
                          Quantity in {category.unit || "units"}
                        </span>
                        <Stepper
                          value={quantity}
                          onChange={setQuantity}
                          label="quantity"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Location */}
          <label
            className={`mt-6 flex items-center justify-between gap-4 px-4 py-4 ${CARD_CLASS}`}
          >
            <span className="text-xs text-neutral-500">Location</span>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Add location"
              aria-label="Location"
              className="min-w-0 flex-1 bg-transparent text-right text-sm text-neutral-900 placeholder:text-neutral-500 focus:outline-none"
            />
          </label>

          {/* When (equipment only) */}
          {isEquipment && (
            <div className={`mt-4 ${CARD_CLASS}`}>
              <button
                type="button"
                onClick={() => setShowCalendar((prev) => !prev)}
                aria-expanded={showCalendar}
                className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left cursor-pointer"
              >
                <span className="text-xs text-neutral-500">When</span>
                <span className="text-sm text-neutral-900">{dateLabel}</span>
              </button>

              {showCalendar && (
                <div className="border-t border-neutral-100 px-4 pb-4 pt-4">
                  <CalendarView
                    startDate={startDate}
                    endDate={endDate}
                    isDisabledDay={isDisabledDay}
                    onDayClick={handleDayClick}
                  />
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowCalendar(false)}
                      className="rounded-full bg-[#D9F8D9] px-5 py-1.5 text-xs font-semibold text-neutral-900 hover:bg-[#c5f2c5] transition cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="mt-8 flex items-center justify-between gap-4 pb-6">
            <button
              type="button"
              onClick={handleClearAll}
              className="text-xs font-medium text-neutral-900 underline underline-offset-2 hover:text-neutral-600 cursor-pointer"
            >
              Clear all
            </button>

            <button
              type="button"
              onClick={handleSearch}
              className="inline-flex h-12 min-w-40 items-center justify-center gap-2 rounded-full bg-[#D9F8D9] px-8 text-sm font-semibold text-neutral-900 hover:bg-[#c5f2c5] active:scale-[0.99] transition cursor-pointer"
            >
              <SearchIcon className="h-4.5 w-4.5" />
              Search
            </button>
          </div>
        </>
      )}
    </div>
  );
}
