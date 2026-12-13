"use client";

import {
  ArrowDownWideNarrow,
  ArrowRight,
  CalendarDays,
  Check,
  CircleAlert,
  Compass,
  MapPin,
  MoonStar,
  Search,
  Sparkles,
  Star,
  UsersRound,
} from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type {
  AggregatedHotelResponse as AggregatedHotel,
  HotelSearchParams,
  HotelSearchPageResponse as HotelSearchPageResult,
  HotelSearchSort,
  HotelSearchStreamEvent,
  SearchSupplierProgress,
  ProviderName,
  ProviderSourceStatusResponse as ProviderSourceStatus,
} from "@/features/hotel-search/contracts/search-contracts";
import styles from "./search-experience.module.css";

export const DEFAULT_SEARCH: HotelSearchParams = {
  destination: "Kyoto",
  checkIn: "2026-12-18",
  checkOut: "2026-12-21",
  guests: 2,
};

const PAGE_SIZE = 8;

const ILLUSTRATIVE_HOTEL_IMAGES = [
  "https://images.unsplash.com/photo-1740324351912-b9189685ab1a?auto=format&fit=crop&w=900&q=82",
  "https://images.unsplash.com/photo-1773017825298-eebc95b42089?auto=format&fit=crop&w=900&q=82",
  "https://images.unsplash.com/photo-1754294681773-25c7a42e503b?auto=format&fit=crop&w=900&q=82",
  "https://images.unsplash.com/photo-1664227430717-9a62112984cf?auto=format&fit=crop&w=900&q=82",
];

function illustrativeHotelImage(hotelId: string): string {
  let hash = 0;
  for (const character of hotelId) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return ILLUSTRATIVE_HOTEL_IMAGES[hash % ILLUSTRATIVE_HOTEL_IMAGES.length];
}

function formatPrice(value: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function countNights(checkIn: string, checkOut: string): number {
  const start = Date.parse(`${checkIn}T00:00:00.000Z`);
  const end = Date.parse(`${checkOut}T00:00:00.000Z`);
  return Math.max(0, Math.round((end - start) / 86_400_000));
}

function hotelTotal(hotel: AggregatedHotel): number {
	return hotel.offers.reduce(
		(lowest, offer) => Math.min(lowest, offer.totalStayPrice),
		Number.POSITIVE_INFINITY,
	);
}

function SearchForm({
  search,
  loading,
  onSearchChange,
  onSubmit,
}: {
  search: HotelSearchParams;
  loading: boolean;
  onSearchChange: (search: HotelSearchParams) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const update = <K extends keyof HotelSearchParams>(
    key: K,
    value: HotelSearchParams[K],
  ) => onSearchChange({ ...search, [key]: value });

  return (
    <form className={styles.searchForm} onSubmit={onSubmit}>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>
          <MapPin aria-hidden="true" size={15} /> Destination
        </span>
        <input
          aria-label="Destination"
          autoComplete="off"
          list="japan-destinations"
          maxLength={80}
          onChange={(event) => update("destination", event.target.value)}
          placeholder="City or region"
          required
          value={search.destination}
        />
        <datalist id="japan-destinations">
          <option value="Kyoto" />
          <option value="Osaka" />
          <option value="Tokyo" />
          <option value="Sapporo" />
          <option value="Fukuoka" />
          <option value="Nara" />
          <option value="Yokohama" />
          <option value="Kanazawa" />
          <option value="Nagoya" />
          <option value="Kobe" />
          <option value="Hakone" />
          <option value="Hiroshima" />
          <option value="Sendai" />
          <option value="Nikko" />
          <option value="Okinawa" />
          <option value="Takayama" />
          <option value="Kamakura" />
          <option value="Nagasaki" />
          <option value="Beppu" />
          <option value="Matsue" />
        </datalist>
      </label>

      <label className={styles.field}>
        <span className={styles.fieldLabel}>
          <CalendarDays aria-hidden="true" size={15} /> Check-in
        </span>
        <input
          aria-label="Check-in"
          onChange={(event) => update("checkIn", event.target.value)}
          required
          type="date"
          value={search.checkIn}
        />
      </label>

      <label className={styles.field}>
        <span className={styles.fieldLabel}>
          <CalendarDays aria-hidden="true" size={15} /> Check-out
        </span>
        <input
          aria-label="Check-out"
          min={search.checkIn}
          onChange={(event) => update("checkOut", event.target.value)}
          required
          type="date"
          value={search.checkOut}
        />
      </label>

      <label className={`${styles.field} ${styles.guestField}`}>
        <span className={styles.fieldLabel}>
          <UsersRound aria-hidden="true" size={15} /> Guests
        </span>
        <select
          aria-label="Guests"
          onChange={(event) => update("guests", Number(event.target.value))}
          value={search.guests}
        >
          {Array.from({ length: 8 }, (_, index) => index + 1).map((count) => (
            <option key={count} value={count}>
              {count} {count === 1 ? "guest" : "guests"}
            </option>
          ))}
        </select>
      </label>

      <button className={styles.searchButton} type="submit">
        {loading ? (
          <span className={styles.buttonSpinner} aria-hidden="true" />
        ) : (
          <Search aria-hidden="true" size={17} />
        )}
        <span>Search stays</span>
      </button>
    </form>
  );
}

function ProviderName({ provider }: { provider: ProviderName }) {
  const letter = provider === "service-a" ? "A" : "B";
  const label = provider === "service-a" ? "Supplier A" : "Supplier B";

  return (
    <span className={`${styles.providerName} ${provider === "service-a" ? styles.providerA : styles.providerB}`}>
      <span aria-hidden="true" className={styles.providerMonogram}>{letter}</span>
      {label}
    </span>
  );
}

function PriceConstellation({ hotels }: { hotels: AggregatedHotel[] }) {
  const points = hotels.slice(0, 12);
  if (points.length === 0) {
    return (
      <div aria-hidden="true" className={`${styles.priceConstellation} ${styles.chartWaiting}`}>
        <span className={styles.chartPoint} />
        <span className={styles.chartPoint} />
        <span className={styles.chartPoint} />
        <span className={styles.chartPoint} />
        <span className={styles.chartCaption}>PRICE FIELD</span>
      </div>
    );
  }

  const low = Math.min(...points.map(hotelTotal));
  const high = Math.max(...points.map(hotelTotal));
  const spread = high - low || 1;
  const coords = points.map((hotel, index) => {
    const x = 18 + (index / Math.max(1, points.length - 1)) * 354;
    const y = 76 - ((hotelTotal(hotel) - low) / spread) * 48;
    return { hotel, x, y, rank: index + 1 };
  });

  return (
    <figure className={styles.priceConstellation}>
      <svg
        aria-label={`Price constellation for ${points.length} lowest-priced hotels`}
        className={styles.chartSvg}
        role="img"
        viewBox="0 0 390 112"
      >
        <path className={styles.chartGuide} d="M18 84H372M18 52H372M18 20H372" />
        <polyline
          className={styles.chartLine}
          points={coords.map(({ x, y }) => `${x},${y}`).join(" ")}
        />
        {coords.map(({ hotel, x, y, rank }) => (
          <g key={hotel.hotelId}>
            <title>{`${rank}. ${hotel.name}: ${formatPrice(hotelTotal(hotel), hotel.offers[0].currency)}`}</title>
            <circle
              className={rank === 1 ? styles.chartBest : styles.chartStar}
              cx={x}
              cy={y}
              r={rank === 1 ? 5.5 : 3.2}
            />
          </g>
        ))}
      </svg>
      <figcaption className={styles.chartCaption}>
        <span>LOWER TOTAL</span>
        <span>HIGHER TOTAL</span>
      </figcaption>
    </figure>
  );
}

function HotelRow({
  hotel,
  rank,
  highlightLabel,
}: {
  hotel: AggregatedHotel;
  rank: number;
  highlightLabel: string | null;
}) {
  const cheapestOffer = hotel.offers.reduce((lowest, offer) =>
    offer.totalStayPrice < lowest.totalStayPrice ? offer : lowest,
  );

  return (
    <article className={styles.hotelRow} aria-labelledby={`hotel-${rank}`}>
      <div className={styles.hotelPhoto}>
        <Image
          alt=""
          aria-hidden="true"
          className={styles.hotelPhotoImage}
          fill
          sizes="(max-width: 700px) 112px, (max-width: 980px) 150px, 184px"
          src={illustrativeHotelImage(hotel.hotelId)}
        />
        <span className={styles.photoNote}>Illustrative image</span>
      </div>
      <div className={styles.hotelDetails}>
        <div className={styles.hotelTitleLine}>
          <h3 id={`hotel-${rank}`}>{hotel.name}</h3>
          {highlightLabel && <span className={styles.bestMarker}><Sparkles aria-hidden="true" size={12} /> {highlightLabel}</span>}
        </div>
        <div className={styles.hotelMeta}>
          <span><MapPin aria-hidden="true" size={13} /> {hotel.city}, {hotel.country}</span>
          <span><span aria-hidden="true" className={styles.ratingStar}><Star fill="currentColor" size={10} /></span> {hotel.rating.toFixed(1)} <span className={styles.reviewCount}>({hotel.reviewCount.toLocaleString()} reviews)</span></span>
          <span>{hotel.maxGuests} guests max</span>
        </div>
        <ul className={styles.amenities} aria-label="Amenities">
          {hotel.amenities.slice(0, 2).map((amenity) => <li key={amenity}>{amenity}</li>)}
        </ul>
      </div>
      <div className={styles.offerList} aria-label={`Lowest available offer for ${hotel.name}`}>
        <div className={styles.offerRow}>
          <div className={styles.offerSource}>
            <ProviderName provider={cheapestOffer.provider} />
            <span className={styles.lowestOffer}><Check aria-hidden="true" size={12} /> Lowest total</span>
          </div>
          <div className={styles.priceStack}>
            <span className={styles.priceCaption}>TOTAL FOR STAY</span>
            <strong>{formatPrice(cheapestOffer.totalStayPrice, cheapestOffer.currency)}</strong>
          </div>
        </div>
      </div>
    </article>
  );
}

function makeSearchUrl(
  search: HotelSearchParams,
  offset: number,
  sort: HotelSearchSort,
  snapshotId?: string,
): string {
  const query = new URLSearchParams({
    destination: search.destination,
    checkIn: search.checkIn,
    checkOut: search.checkOut,
    guests: String(search.guests),
    offset: String(offset),
    limit: String(PAGE_SIZE),
    sort,
  });
  if (snapshotId) query.set("snapshotId", snapshotId);
  return `/api/search?${query.toString()}`;
}

async function* readSearchEvents(response: Response): AsyncGenerator<HotelSearchStreamEvent> {
  if (!response.ok || !response.headers?.get("content-type")?.includes("application/x-ndjson")) {
    const payload = await response.json();
    yield response.ok ? { type: "complete", page: payload } : { ...payload, type: "error" };
    return;
  }

  const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
  if (!reader) throw new Error("The search response was empty.");
  let pending = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const lines = (pending + chunk.value).split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (line.trim()) yield JSON.parse(line) as HotelSearchStreamEvent;
      }
    }
    if (pending.trim()) yield JSON.parse(pending) as HotelSearchStreamEvent;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export default function SearchExperience() {
  const [search, setSearch] = useState(DEFAULT_SEARCH);
  const [hotels, setHotels] = useState<AggregatedHotel[]>([]);
  const [priceHighlights, setPriceHighlights] = useState<AggregatedHotel[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [snapshotId, setSnapshotId] = useState<string>();
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [supplierProgress, setSupplierProgress] = useState<SearchSupplierProgress[] | null>(null);
  const [sources, setSources] = useState<ProviderSourceStatus[]>([]);
  const [partial, setPartial] = useState(false);
  const [cacheHit, setCacheHit] = useState(false);
  const [resultParams, setResultParams] = useState<HotelSearchParams | null>(null);
  const [errorSources, setErrorSources] = useState<ProviderSourceStatus[] | null>(null);
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [sortBy, setSortBy] = useState<"price" | "rating">("price");
  const [loadingMore, setLoadingMore] = useState(false);
  const [snapshotExpired, setSnapshotExpired] = useState(false);
  const [pageError, setPageError] = useState("");
  const [loadedCount, setLoadedCount] = useState(0);
  const generationRef = useRef(0);
  const loadingMoreRef = useRef(false);
  const mainControllerRef = useRef<AbortController | null>(null);
  const pageControllerRef = useRef<AbortController | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const runSearch = useCallback(async (
    nextSearch: HotelSearchParams,
    nextSort: HotelSearchSort,
  ) => {
    generationRef.current += 1;
    const generation = generationRef.current;
    mainControllerRef.current?.abort();
    pageControllerRef.current?.abort();
    const controller = new AbortController();
    mainControllerRef.current = controller;
    loadingMoreRef.current = false;
    setStatus("loading");
    setSnapshotExpired(false);
    setErrorMessage("");
    setErrorSources(null);
    setPageError("");
    setLoadingMore(false);
    setHotels([]);
    setPriceHighlights([]);
    setTotal(0);
    setHasMore(false);
    setNextOffset(null);
    setLoadedCount(0);
    setSources([]);
    setSupplierProgress(null);
    setResultParams(nextSearch);
    setSortBy(nextSort);
    setPartial(false);
    setCacheHit(false);

    try {
      const url = makeSearchUrl(nextSearch, 0, nextSort).replace("/api/search?", "/api/search/stream?");
      const response = await fetch(url, { signal: controller.signal });
      for await (const event of readSearchEvents(response)) {
        if (generation !== generationRef.current) return;
        if (event.type === "error") {
          setErrorSources(event.sources ?? null);
          throw new Error(event.error);
        }
        const { page } = event;
        setHotels(page.hotels);
        setPriceHighlights(page.priceHighlights);
        setTotal(page.total);

        if (event.type === "preview") {
          setSupplierProgress(event.suppliers);
          continue;
        }

        setSnapshotId(page.snapshotId);
        setHasMore(page.hasMore);
        setNextOffset(page.nextOffset);
        setSources(page.sources);
        setPartial(page.partial);
        setCacheHit(page.cacheHit);
        setLoadedCount(page.hotels.length);
        setStatus("success");
        return;
      }
      throw new Error("The search ended before the final results arrived.");
    } catch (error) {
      if (generation !== generationRef.current) return;
      if (error instanceof Error && error.name === "AbortError") return;
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : "We could not complete that search. Check your connection and try again.",
      );
      setHotels([]);
      setPriceHighlights([]);
      setStatus("error");
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (
      loadingMoreRef.current ||
      !hasMore ||
      nextOffset === null ||
      status !== "success"
    ) return;

    const generation = generationRef.current;
    const query = resultParams ?? search;
    const controller = new AbortController();
    pageControllerRef.current = controller;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setPageError("");

    try {
      const response = await fetch(makeSearchUrl(query, nextOffset, sortBy, snapshotId), {
        signal: controller.signal,
      });
      const payload = await response.json() as HotelSearchPageResult | { error?: string };
      if (generation !== generationRef.current) return;
      if (!response.ok) {
        setSnapshotExpired(response.status === 410);
        throw new Error("error" in payload ? payload.error : undefined);
      }
      const page = payload as HotelSearchPageResult;
      setHotels((current) => [...current, ...page.hotels]);
      setNextOffset(page.nextOffset);
      setHasMore(page.hasMore);
      setLoadedCount((current) => current + page.hotels.length);
    } catch (error) {
      if (generation !== generationRef.current) return;
      if (error instanceof Error && error.name === "AbortError") return;
      setPageError(
        error instanceof Error && error.message
          ? error.message
          : "We could not load more hotels. Check your connection and retry.",
      );
    } finally {
      if (generation === generationRef.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [hasMore, nextOffset, resultParams, search, snapshotId, sortBy, status]);

  useEffect(() => {
    const initialSearch = window.setTimeout(() => {
      void runSearch(DEFAULT_SEARCH, "price");
    }, 0);
    return () => {
      window.clearTimeout(initialSearch);
      generationRef.current += 1;
      mainControllerRef.current?.abort();
      pageControllerRef.current?.abort();
    };
  }, [runSearch]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || status !== "success" || !hasMore || loadingMore || pageError) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore();
      },
      { rootMargin: "320px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadMore, loadingMore, pageError, status]);

  const sortedHotels = hotels;

  const displaySearch = resultParams ?? search;
  const nights = countNights(displaySearch.checkIn, displaySearch.checkOut);
  const unavailableProviders = sources.filter((source) => source.status === "unavailable");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runSearch(search, sortBy);
  }

  function handleSortChange(nextSort: HotelSearchSort) {
    setSortBy(nextSort);
    void runSearch(resultParams ?? search, nextSort);
  }

  const providerSummary = status === "success"
    ? sources
    : status === "error" && errorSources
      ? errorSources
      : status === "loading" && supplierProgress
        ? supplierProgress
        : [
          { provider: "service-a" as const, status: "unknown" as const },
          { provider: "service-b" as const, status: "unknown" as const },
        ];

  return (
    <main className={styles.pageShell}>
      <header className={styles.topBar}>
        <a aria-label="Stay Atlas home" className={styles.wordmark} href="#top">
          <span className={styles.brandSymbol}><Compass aria-hidden="true" size={17} /></span>
          <span>stay<span className={styles.wordmarkAccent}>atlas</span></span>
        </a>
        <div className={styles.topMeta}>
          <span className={styles.syntheticBadge}><span /> Synthetic supplier data</span>
          <span className={styles.topMetaDivider} aria-hidden="true" />
          <span className={styles.currencyLabel}>JPY · Japan</span>
        </div>
      </header>

      <section className={styles.hero} id="top">
        <div className={styles.heroCopy}>
          <div className={styles.titleBlock}>
            <span className={styles.titleIcon}><Compass aria-hidden="true" size={18} /></span>
            <span className={styles.titleAside}>A clearer way to compare stays</span>
          </div>
          <h1>Find a stay<br /><em>worth looking forward to.</em></h1>
          <p>Compare the lowest total for your dates across two suppliers.</p>
        </div>
        <div className={styles.heroAside} aria-hidden="true">
          <div className={styles.orbitGuide} />
          <span className={styles.orbitDot} />
          <span className={`${styles.orbitDot} ${styles.orbitDotSecond}`} />
          <span className={`${styles.orbitDot} ${styles.orbitDotThird}`} />
          <span className={styles.orbitCaption}>PRICE / STAY</span>
        </div>
      </section>

      <section aria-label="Hotel search" className={styles.searchPanel}>
        <SearchForm
          loading={status === "loading"}
          onSearchChange={setSearch}
          onSubmit={handleSubmit}
          search={search}
        />
      </section>

      <section aria-label="Provider status" className={styles.sourceStrip}>
        <span className={styles.sourceTitle}>LIVE SOURCES</span>
        {providerSummary.map(({ provider, status: providerStatus }) => (
          <span className={styles.sourceState} key={provider}>
            <span className={(providerStatus === "available" || providerStatus === "complete") ? styles.sourceDot : providerStatus === "unavailable" ? styles.sourceDotOff : styles.sourceDotUnknown} />
            {provider === "service-a" ? "Supplier A" : "Supplier B"}
            <span className={styles.sourceStateText}>
              {providerStatus === "unknown" && status === "loading" ? "checking" : providerStatus}
            </span>
          </span>
        ))}
        <span className={styles.sourceLatency}>5 seconds per supplier call</span>
      </section>

      <section aria-labelledby="results-heading" className={styles.resultsSection}>
        <div className={styles.resultsHeading}>
          <div className={styles.resultsIntro}>
            <div className={styles.resultsTitleLine}>
              <h2 id="results-heading">{displaySearch.destination || "Your destination"}</h2>
              <ArrowRight aria-hidden="true" className={styles.headingArrow} size={18} />
              <span className={styles.countryLabel}>Japan</span>
            </div>
            <p>
              {nights} {nights === 1 ? "night" : "nights"} · {displaySearch.guests} {displaySearch.guests === 1 ? "guest" : "guests"}
              {status === "success" && <span> · {total.toLocaleString()} matched hotels</span>}
            </p>
          </div>
          <div className={styles.chartAndSort}>
            <PriceConstellation hotels={priceHighlights} />
            <label className={styles.sortControl}>
              <ArrowDownWideNarrow aria-hidden="true" size={14} />
              <span>Sort</span>
              <select aria-label="Sort results" onChange={(event) => handleSortChange(event.target.value as HotelSearchSort)} value={sortBy}>
                <option value="price">Lowest total</option>
                <option value="rating">Top rated</option>
              </select>
            </label>
          </div>
        </div>

        {cacheHit && status === "success" && (
          <p className={styles.cacheNote}><Check aria-hidden="true" size={13} /> Served from the 15-minute search cache</p>
        )}

        {status === "loading" && (
          <div className={styles.loadingState} role="status" aria-live="polite">
            <span className={styles.loadingGlyph}><MoonStar aria-hidden="true" size={18} /></span>
            <span>{hotels.length > 0 ? "Checking more offers… Prices and order may change." : "Checking both suppliers"}</span>
            <span className={styles.loadingTrail} aria-hidden="true"><i /><i /><i /></span>
          </div>
        )}

        {status === "error" && (
          <div className={styles.errorState} role="alert">
            <CircleAlert aria-hidden="true" size={18} />
            <div><strong>Search paused</strong><span>{errorMessage}</span></div>
            <button onClick={() => void runSearch(search, sortBy)} type="button">Try again</button>
          </div>
        )}

        {status === "success" && partial && unavailableProviders.length > 0 && (
          <div className={styles.partialState} role="alert">
            <CircleAlert aria-hidden="true" size={17} />
            <span>{unavailableProviders.map((source) => source.provider === "service-a" ? "Supplier A" : "Supplier B").join(" and ")} is temporarily unavailable. Showing the offers we could retrieve.</span>
          </div>
        )}

        {status === "success" && total === 0 && (
          <div className={styles.emptyState}>
            <span className={styles.emptyStar}><MoonStar aria-hidden="true" size={22} /></span>
            <h3>No stays found for this search</h3>
            <p>Try a nearby city or reduce the guest count to see more sample offers.</p>
          </div>
        )}

        {(status === "success" || status === "loading") && hotels.length > 0 && (
          <>
            <div className={styles.resultsLabel}>
              <span><span className={styles.legendStar} /> HOTEL / SUPPLIER</span>
              <span className={styles.totalColumnLabel}>LOWEST TOTAL · {nights} NIGHTS</span>
            </div>
            <div className={styles.hotelList}>
              {sortedHotels.map((hotel, index) => (
                <HotelRow
                  hotel={hotel}
                  key={hotel.hotelId}
                  rank={index + 1}
                  highlightLabel={index === 0 ? sortBy === "price" ? "Best total" : "Top rated" : null}
                />
              ))}
            </div>
            {status === "success" && <p className={styles.resultsProgress} role="status" aria-live="polite">
              {Math.min(loadedCount, total).toLocaleString()} of {total.toLocaleString()} hotels loaded
            </p>}
            {loadingMore && (
              <div className={styles.loadingMore} role="status" aria-live="polite">
                <span className={styles.buttonSpinner} aria-hidden="true" /> Loading more hotels
              </div>
            )}
            {pageError && (
              <div className={styles.pageError} role="alert">
                <span>Could not load more hotels. {pageError}</span>
                <button onClick={() => snapshotExpired ? void runSearch(displaySearch, sortBy) : void loadMore()} type="button">
                  {snapshotExpired ? "Run search again" : "Retry loading hotels"}
                </button>
              </div>
            )}
            {hasMore && !pageError && (
              <div aria-hidden="true" className={styles.scrollSentinel} ref={sentinelRef} />
            )}
          </>
        )}
      </section>

      <footer className={styles.footer}>
        <span><MoonStar aria-hidden="true" size={14} /> Stay Atlas</span>
        <span>Demonstration only · synthetic listings and prices · not bookable</span>
      </footer>
    </main>
  );
}
