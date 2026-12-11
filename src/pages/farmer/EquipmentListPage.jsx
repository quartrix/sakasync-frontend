import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { USE_SAMPLE_DATA } from "../../config";
import SampleBanner from "../../components/SampleBanner";
import EquipmentCard from "../../components/EquipmentCard";
import PoolCard from "../../components/PoolCard";
import PhotoFrame from "../../components/PhotoFrame";
import { MenuIcon, SearchIcon, ChevronRightIcon } from "../../components/Icons";
import {
  LoadingState,
  ErrorState,
  EmptyState,
} from "../../components/PageStates";

// Sample data shown ONLY when VITE_USE_SAMPLE_DATA=true
const SAMPLE_EQUIPMENT = {
  categories: [
    { id: "c1", name: "Farm tractors", imageUrl: "" },
    { id: "c2", name: "Compact tractors", imageUrl: "" },
    { id: "c3", name: "Harvesters", imageUrl: "" },
  ],
  popular: [
    {
      id: "e1",
      name: "Farm tractor",
      pricePerDay: 2500,
      rating: 4.9,
      imageUrl: "",
    },
    {
      id: "e2",
      name: "Hand tractor",
      pricePerDay: 1200,
      rating: 4.8,
      imageUrl: "",
    },
    {
      id: "e3",
      name: "Combine harvester",
      pricePerDay: 4000,
      rating: 4.9,
      imageUrl: "",
    },
  ],
  sections: [
    {
      id: "s1",
      title: "For land preparation",
      items: [
        {
          id: "e4",
          name: "Farm tractor",
          pricePerDay: 2500,
          rating: 4.9,
          imageUrl: "",
        },
        {
          id: "e5",
          name: "Compact tractor",
          pricePerDay: 1800,
          rating: 4.7,
          imageUrl: "",
        },
      ],
    },
    {
      id: "s2",
      title: "Harvest & irrigation",
      items: [
        {
          id: "e6",
          name: "Water pump",
          pricePerDay: 900,
          rating: 4.6,
          imageUrl: "",
        },
        {
          id: "e7",
          name: "Rice harvester",
          pricePerDay: 3500,
          rating: 4.8,
          imageUrl: "",
        },
      ],
    },
  ],
};

const SAMPLE_POOLS = {
  canRequestPool: true,
  open: [
    {
      id: "p1",
      name: "Rice seed",
      price: 45,
      unit: "kg",
      closesAt: "2026-12-20",
      currentQuantity: 1500,
      targetQuantity: 2000,
      imageUrl: "",
    },
    {
      id: "p2",
      name: "Fertilizer",
      price: 950,
      unit: "bag",
      closesAt: "2026-12-25",
      currentQuantity: 75,
      targetQuantity: 100,
      imageUrl: "",
    },
  ],
  recommended: [
    {
      id: "p3",
      name: "Fertilizer",
      price: 950,
      unit: "bag",
      closesAt: "2026-12-25",
      currentQuantity: 75,
      targetQuantity: 100,
      imageUrl: "",
    },
    {
      id: "p4",
      name: "Corn seed",
      price: 280,
      unit: "kg",
      closesAt: "2026-12-24",
      currentQuantity: 180,
      targetQuantity: 300,
      imageUrl: "",
    },
  ],
};

const EMPTY_EQUIPMENT = { categories: [], popular: [], sections: [] };
const EMPTY_POOLS = { open: [], recommended: [] };

const TABS = [
  { key: "all", label: "All" },
  { key: "equipment", label: "Equipment reservation" },
  { key: "pools", label: "Bulk inputs" },
];

// Section title + chevron + horizontally scrolling row. Hidden when empty.
function Section({ title, hasItems, children }) {
  if (!hasItems) return null;

  return (
    <section className="mt-6 first:mt-0">
      <button
        type="button"
        aria-label={`See all: ${title}`}
        className="mb-3 flex w-full items-center justify-between text-left text-neutral-900 cursor-pointer"
      >
        <h2 className="text-[20px] font-semibold tracking-[-0.01em] md:text-[22px]">
          {title}
        </h2>
        <ChevronRightIcon />
      </button>

      <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:grid md:grid-cols-4 md:gap-4 md:overflow-visible md:px-0 lg:grid-cols-5">
        {children}
      </div>
    </section>
  );
}

export default function EquipmentListPage({
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getEquipmentExplore)
  onLoadEquipment,
  // [FRONTEND -> BACKEND] Callback from apiClient.js (getPoolsExplore)
  onLoadPools,
  // [FRONTEND -> BACKEND] Optional callback to save a favorite (not in apiClient.js yet)
  onToggleFavorite,
}) {
  const navigate = useNavigate();

  // [BACKEND -> FRONTEND] Equipment and pool records returned by the backend
  const [equipment, setEquipment] = useState(
    USE_SAMPLE_DATA ? SAMPLE_EQUIPMENT : EMPTY_EQUIPMENT,
  );
  const [pools, setPools] = useState(
    USE_SAMPLE_DATA ? SAMPLE_POOLS : EMPTY_POOLS,
  );

  const [isLoading, setIsLoading] = useState(
    Boolean(onLoadEquipment || onLoadPools) && !USE_SAMPLE_DATA,
  );
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [favoriteIds, setFavoriteIds] = useState([]);

  const [searchParams] = useSearchParams();
  const filterKey = searchParams.toString();

  const initialTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(
    initialTab === "equipment" || initialTab === "pools" ? initialTab : "all",
  );

  // [FRONTEND <-> BACKEND] Fetch equipment and bulk-pool listings
  useEffect(() => {
    if ((!onLoadEquipment && !onLoadPools) || USE_SAMPLE_DATA) return;

    let cancelled = false;

    const loadExplore = async () => {
      try {
        setIsLoading(true);
        setError("");

        const filters = Object.fromEntries(new URLSearchParams(filterKey));
        delete filters.tab;

        const [equipmentData, poolData] = await Promise.all([
          onLoadEquipment ? onLoadEquipment(filters) : EMPTY_EQUIPMENT,
          onLoadPools ? onLoadPools(filters) : EMPTY_POOLS,
        ]);

        if (!cancelled) {
          // [BACKEND -> FRONTEND]
          // Equipment: { categories: [{ id, name, imageUrl }],
          //              popular: [{ id, name, pricePerDay, rating, imageUrl, isFavorite }],
          //              sections: [{ id, title, items: [same as popular] }] }
          // Pools: { open: [...], recommended: [{ id, name, price, unit, closesAt,
          //          currentQuantity, targetQuantity, imageUrl }] }
          // PROVISIONAL: confirm field names with backend teammate.
          // Popular / recommended / totals are all decided by the backend.
          setEquipment({ ...EMPTY_EQUIPMENT, ...equipmentData });
          setPools({ ...EMPTY_POOLS, ...poolData });
          setFavoriteIds(
            [
              ...(equipmentData?.popular || []),
              ...(equipmentData?.sections || []).flatMap((s) => s.items || []),
            ]
              .filter((item) => item.isFavorite)
              .map((item) => item.id),
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "Failed to load listings.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadExplore();

    return () => {
      cancelled = true;
    };
  }, [onLoadEquipment, onLoadPools, reloadKey, filterKey]);

  const handleToggleFavorite = async (id) => {
    const wasFavorite = favoriteIds.includes(id);

    // Update the heart right away
    setFavoriteIds((prev) =>
      wasFavorite ? prev.filter((x) => x !== id) : [...prev, id],
    );

    if (USE_SAMPLE_DATA || !onToggleFavorite) return;

    try {
      // [FRONTEND -> BACKEND] Save the favorite choice (endpoint not defined yet)
      // ASSUMED: confirm with backend teammate
      await onToggleFavorite(id, !wasFavorite);
    } catch {
      // Undo the heart if the backend rejected it
      setFavoriteIds((prev) =>
        wasFavorite ? [...prev, id] : prev.filter((x) => x !== id),
      );
    }
  };

  const openEquipment = (item) => navigate(`/farmer/equipment/${item.id}`);
  const openPool = (pool) => navigate(`/farmer/pools/${pool.id}`);

  // Display-only search over the names already loaded from the backend
  const query = search.trim().toLowerCase();
  const matches = (item) => !query || item.name?.toLowerCase().includes(query);

  const categories = (equipment.categories || []).filter(matches);
  const popular = (equipment.popular || []).filter(matches);
  const sections = (equipment.sections || [])
    .map((section) => ({
      ...section,
      items: (section.items || []).filter(matches),
    }))
    .filter((section) => section.items.length > 0);
  const openPools = (pools.open || []).filter(matches);
  const recommendedPools = (pools.recommended || []).filter(matches);

  const showEquipmentCategories = activeTab === "all";
  const showEquipment = activeTab === "all" || activeTab === "equipment";
  const showEquipmentSections = activeTab === "equipment";
  const showPools = activeTab === "all" || activeTab === "pools";
  const showRecommended = activeTab === "pools";

  const hasContent =
    (showEquipmentCategories && categories.length > 0) ||
    (showEquipment && popular.length > 0) ||
    (showEquipmentSections && sections.length > 0) ||
    (showPools && openPools.length > 0) ||
    (showRecommended && recommendedPools.length > 0);

  const renderEquipmentCard = (item) => (
    <EquipmentCard
      key={item.id}
      item={item}
      isFavorite={favoriteIds.includes(item.id)}
      onOpen={openEquipment}
      onToggleFavorite={handleToggleFavorite}
    />
  );

  const renderPoolCard = (pool) => (
    <PoolCard key={pool.id} pool={pool} onOpen={openPool} />
  );

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-80px)] w-full max-w-md flex-col bg-white px-5 pt-5 md:max-w-5xl md:px-8 md:pt-8">
      {/* Search Bar */}
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          aria-label="Open menu"
          className="flex h-8 w-8 shrink-0 items-center justify-center text-neutral-900 cursor-pointer"
        >
          <MenuIcon />
        </button>

        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-neutral-700" />
          <input
            type="search"
            value={search}
            onFocus={() => navigate("/farmer/search")}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search farm essentials"
            aria-label="Search farm essentials"
            className="h-12 w-full rounded-full border border-neutral-100 bg-white pl-11 pr-4 text-base text-neutral-900 shadow-[0_2px_10px_rgba(0,0,0,0.06)] placeholder:text-neutral-600 focus:outline-none focus:ring-2 focus:ring-[#286c34]/20"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-5 flex items-end justify-between" role="tablist">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 whitespace-nowrap border-b pb-1.5 text-center text-xs transition cursor-pointer ${
                isActive
                  ? "border-neutral-900 font-semibold text-neutral-900"
                  : "border-transparent font-medium text-neutral-500 hover:text-neutral-800"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Shows only when VITE_USE_SAMPLE_DATA=true */}

      {!isLoading &&
        !error &&
        activeTab === "pools" &&
        pools.canRequestPool && (
          <button
            type="button"
            onClick={() => navigate("/farmer/pools/request")}
            className="mb-4 h-11 w-full rounded-full bg-[#D9F8D9] text-sm font-semibold text-neutral-900 hover:bg-[#c5f2c5] active:scale-[0.99] transition cursor-pointer"
          >
            + Request a pool
          </button>
        )}

      {!isLoading && <SampleBanner className="mb-3" />}

      {isLoading && <LoadingState message="Loading listings..." />}

      {!isLoading && error && (
        <ErrorState
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      )}

      {!isLoading && !error && !hasContent && (
        <EmptyState
          title={query ? "No results found" : "Nothing to show yet"}
          text={
            query
              ? "Try a different search word."
              : "Equipment and bulk-buy pools will appear here once they are available."
          }
        />
      )}

      {!isLoading && !error && hasContent && (
        <div className="pb-6">
          {showEquipmentCategories && (
            <Section
              title="Equipment categories"
              hasItems={categories.length > 0}
            >
              {categories.map((category) => (
                <div key={category.id} className="w-[136px] shrink-0 md:w-auto">
                  <PhotoFrame
                    src={category.imageUrl}
                    alt={category.name}
                    className="h-[136px] w-[136px] rounded-2xl md:aspect-square md:h-auto md:w-full"
                  />
                  <p className="mt-2 truncate text-sm font-medium text-neutral-900">
                    {category.name}
                  </p>
                </div>
              ))}
            </Section>
          )}

          {showEquipment && (
            <Section title="Popular equipment" hasItems={popular.length > 0}>
              {popular.map(renderEquipmentCard)}
            </Section>
          )}

          {showEquipmentSections &&
            sections.map((section) => (
              <Section key={section.id} title={section.title} hasItems>
                {section.items.map(renderEquipmentCard)}
              </Section>
            ))}

          {showPools && (
            <Section
              title="Open bulk-buy pools"
              hasItems={openPools.length > 0}
            >
              {openPools.map(renderPoolCard)}
            </Section>
          )}

          {showRecommended && (
            <Section
              title="Recommended pools"
              hasItems={recommendedPools.length > 0}
            >
              {recommendedPools.map(renderPoolCard)}
            </Section>
          )}
        </div>
      )}
    </div>
  );
}
