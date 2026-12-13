import { describe, expect, it, vi } from "vitest";
import { SearchHotels, AllProvidersUnavailableError } from "./search-hotels";
import type { CachedSearchResult, HotelProvider, SearchResultCache } from "./ports";
import { HotelSearchCriteria } from "../domain/value-objects";
import type { SupplierHotelRecord } from "../domain/hotel";
import { MemorySearchResultCache } from "../infrastructure/cache/memory-search-result-cache";

const criteria = HotelSearchCriteria.create({
  destination: "Kyoto",
  checkIn: "2026-12-18",
  checkOut: "2026-12-21",
  guests: 2,
});

const product = (
  provider: "service-a" | "service-b",
  id: string,
  name: string,
  price: number,
  rating = 4.2,
): SupplierHotelRecord => ({
  provider,
  providerProductId: `${provider}-product-${id}`,
  internalProductId: `${provider}-internal-${id}`,
  name,
  city: "Kyoto",
  country: "Japan",
  rating,
  reviewCount: 88,
  maxGuests: 4,
  nightlyPrice: price,
  currency: "JPY",
  amenities: ["Wi-Fi"],
});

function provider(
  name: "service-a" | "service-b",
  products: SupplierHotelRecord[],
  fail = false,
): HotelProvider {
  return {
    provider: name,
    search: vi.fn(async () => {
      if (fail) throw new Error("supplier unavailable");
      return { products, nextOffset: null };
    }),
  };
}

class TestCache implements SearchResultCache {
  readonly entries = new Map<string, CachedSearchResult>();
  get(key: string) { return this.entries.get(key); }
  set(key: string, value: CachedSearchResult) { this.entries.set(key, value); }
}

describe("SearchHotels application use case", () => {
  it("calls providers concurrently and returns partial results when one fails", async () => {
    const first = provider("service-a", [product("service-a", "1", "Lantern House", 18_000)]);
    const second = provider("service-b", [product("service-b", "2", "Alder House", 12_000)], true);
    const useCase = new SearchHotels({ providers: [first, second], cache: new TestCache() });

    const result = await useCase.execute(criteria, { offset: 0, limit: 8, sort: "price" });

    expect(first.search).toHaveBeenCalledOnce();
    expect(second.search).toHaveBeenCalledOnce();
    expect(result).toMatchObject({ partial: true, total: 1, sources: [
      { provider: "service-a", status: "available" },
      { provider: "service-b", status: "unavailable" },
    ] });
  });

  it("reuses the complete cached search for later pages and sorts before slicing", async () => {
    const first = provider("service-a", [
      product("service-a", "1", "Cedar House", 12_000),
      product("service-a", "2", "Alder House", 10_000),
      product("service-a", "3", "Birch House", 10_000),
    ]);
    const second = provider("service-b", []);
    const useCase = new SearchHotels({ providers: [first, second], cache: new TestCache() });

    const page1 = await useCase.execute(criteria, { offset: 0, limit: 2, sort: "price" });
    const page2 = await useCase.execute(criteria, { offset: 2, limit: 2, sort: "price" });

    expect(page1.hotels.map((hotel) => hotel.name)).toEqual(["Alder House", "Birch House"]);
    expect(page2.hotels.map((hotel) => hotel.name)).toEqual(["Cedar House"]);
    expect(page2.cacheHit).toBe(true);
    expect(first.search).toHaveBeenCalledOnce();
    expect(second.search).toHaveBeenCalledOnce();
  });

  it("uses distinct search keys and refreshes the cache after fifteen minutes", async () => {
    let now = 1_000;
    const cache = new MemorySearchResultCache(() => now);
    const first = provider("service-a", [product("service-a", "1", "Lantern House", 18_000)]);
    const second = provider("service-b", []);
    const useCase = new SearchHotels({ providers: [first, second], cache });
    const page = { offset: 0, limit: 8, sort: "price" as const };

    await useCase.execute(criteria, page);
    await useCase.execute(criteria, page);
    await useCase.execute(HotelSearchCriteria.create({
      destination: "Osaka",
      checkIn: "2026-12-18",
      checkOut: "2026-12-21",
      guests: 2,
    }), page);
    now += 15 * 60 * 1_000 + 1;
    const refreshed = await useCase.execute(criteria, page);

    expect(refreshed.cacheHit).toBe(false);
    expect(first.search).toHaveBeenCalledTimes(3);
    expect(second.search).toHaveBeenCalledTimes(3);
  });

  it("matches only the mapped offer, ranks adjusted totals, and reuses the snapshot", async () => {
    const first = product("service-a", "1", "Lantern House", 12_000);
    const second = product("service-b", "2", "Lantern House", 14_000);
    const rival = product("service-a", "3", "Alder House", 10_000);
    const findPrices = vi.fn(async () => [{
      internalProductId: second.internalProductId,
      ourNightlyPrice: 7_000,
      competitorNightlyPrice: 8_000,
      currency: "JPY",
    }]);
    const useCase = new SearchHotels({
      providers: [provider("service-a", [first, rival]), provider("service-b", [second])],
      cache: new TestCache(),
      competitorPricing: { findPrices },
    });

    const page = await useCase.execute(criteria, { offset: 0, limit: 1, sort: "price" });
    expect(page.hotels[0].name).toBe("Lantern House");
    expect(page.hotels[0].toSnapshot().offers.map((offer) => [
      offer.provider, offer.totalStayPrice.amount,
    ])).toEqual([["service-b", 24_000], ["service-a", 36_000]]);
    const next = await useCase.execute(criteria, {
      offset: 1, limit: 1, sort: "price", snapshotId: page.snapshotId,
    });
    expect(next.hotels[0].name).toBe("Alder House");
    expect(next.cacheHit).toBe(true);
    expect(findPrices).toHaveBeenCalledExactlyOnceWith(
      [first.internalProductId, rival.internalProductId, second.internalProductId], criteria,
    );
  });

  it("keeps supplier prices and availability when competitor lookup fails", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const useCase = new SearchHotels({
        providers: [provider("service-a", [product("service-a", "1", "Lantern House", 12_000)])],
        cache: new TestCache(),
        competitorPricing: { findPrices: async () => { throw new Error("lookup failed"); } },
      });
      const page = await useCase.execute(criteria, { offset: 0, limit: 8, sort: "price" });
      expect(page.partial).toBe(false);
      expect(page.hotels[0].toSnapshot().offers[0].nightlyPrice.amount).toBe(12_000);
      expect(warning).toHaveBeenCalledOnce();
    } finally {
      warning.mockRestore();
    }
  });

  it("publishes batches before completion and pins the final ranking", async () => {
    const first = product("service-a", "1", "Lantern House", 12_000);
    const rival = product("service-a", "2", "Alder House", 10_000);
    const cheaper = product("service-b", "3", "Lantern House", 14_000);
    const later = Promise.withResolvers<void>();
    const firstPreview = Promise.withResolvers<void>();
    const previews: string[][] = [];
    const useCase = new SearchHotels({
      providers: [
        provider("service-a", [first, rival]),
        { provider: "service-b", search: async (_criteria, offset) => {
          if (!offset) {
            await later.promise;
            return { products: [cheaper], nextOffset: 1 };
          }
          throw new Error("second batch failed");
        } },
      ],
      cache: new TestCache(),
      competitorPricing: { findPrices: async (ids) => ids.includes(cheaper.internalProductId) ? [{
        internalProductId: cheaper.internalProductId, currency: "JPY",
        ourNightlyPrice: 14_000, competitorNightlyPrice: 8_000,
      }] : [] },
    });
    const result = useCase.execute(criteria, { offset: 0, limit: 1, sort: "price" }, {
      signal: new AbortController().signal,
      preview(page) {
        expect(page.hasMore).toBe(false);
        expect(page.snapshotId).toBeUndefined();
        previews.push(page.hotels.map((hotel) => hotel.name));
        firstPreview.resolve();
      },
    });

    await firstPreview.promise;
    expect(previews).toEqual([["Alder House"]]);
    later.resolve();
    const final = await result;
    expect(previews.at(-1)).toEqual(["Lantern House"]);
    expect(final.partial).toBe(true);
    expect(final.total).toBe(2);
    expect(final.hotels[0].toSnapshot().offers[0].provider).toBe("service-b");
    const next = await useCase.execute(criteria, {
      offset: 1, limit: 1, sort: "price", snapshotId: final.snapshotId,
    });
    expect(next.cacheHit).toBe(true);
    expect(next.hotels[0].name).toBe("Alder House");
  });

  it("stops requesting supplier batches and skips the cache after cancellation", async () => {
    const controller = new AbortController();
    const first = product("service-a", "1", "Lantern House", 12_000);
    const search = vi.fn(async () => ({ products: [first], nextOffset: 1 }));
    const cache = new TestCache();
    const useCase = new SearchHotels({ providers: [{ provider: "service-a", search }], cache });

    await expect(useCase.execute(criteria, { offset: 0, limit: 8, sort: "price" }, {
      signal: controller.signal,
      preview: () => controller.abort(),
    })).rejects.toMatchObject({ name: "AbortError" });
    expect(search).toHaveBeenCalledOnce();
    expect(cache.entries.size).toBe(0);
  });

  it("throws a source-aware error if every provider fails", async () => {
    const first = provider("service-a", [], true);
    const second = provider("service-b", [], true);
    const useCase = new SearchHotels({ providers: [first, second], cache: new TestCache() });

    await expect(useCase.execute(criteria, { offset: 0, limit: 8, sort: "price" }))
      .rejects.toBeInstanceOf(AllProvidersUnavailableError);
  });
});
