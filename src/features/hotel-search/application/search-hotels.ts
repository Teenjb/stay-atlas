import { matchCompetitorPrice } from "../domain/competitor-pricing";
import type { CompetitorPrice } from "../domain/competitor-pricing";
import type { CompetitorPricing } from "./ports";
import { randomUUID } from "node:crypto";
import type { SupplierHotelRecord } from "../domain/hotel";
import { HotelSearch } from "../domain/hotel-search";
import type { HotelSearchSort } from "../domain/hotel-search";
import type { Hotel } from "../domain/hotel";
import type { HotelSearchCriteria } from "../domain/value-objects";
import type { CachedSearchResult, HotelProvider, ProviderSourceStatus, SearchResultCache } from "./ports";

const SEARCH_CACHE_TTL_MS = 15 * 60 * 1_000;

const PARTIAL_CACHE_TTL_MS = 30_000;

export class SearchSnapshotExpiredError extends Error {}

export interface HotelSearchPageRequest {
  snapshotId?: string;
  offset: number;
  limit: number;
  sort: HotelSearchSort;
}

export interface HotelSearchPage {
  snapshotId?: string;
  hotels: Hotel[];
  priceHighlights: Hotel[];
  sources: ProviderSourceStatus[];
  partial: boolean;
  cacheHit: boolean;
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  nextOffset: number | null;
  sort: HotelSearchSort;
}

export class AllProvidersUnavailableError extends Error {
  constructor(readonly sources: ProviderSourceStatus[]) {
    super("Both hotel providers are unavailable. Please try again shortly.");
    this.name = "AllProvidersUnavailableError";
  }
}

export type SupplierProgress = "checking" | "complete" | "unavailable";

interface SearchProgress {
  signal: AbortSignal;
  preview(page: HotelSearchPage, suppliers: { provider: HotelProvider["provider"]; status: SupplierProgress }[]): void;
}

export class SearchHotels {
  constructor(private readonly dependencies: {
    providers: readonly HotelProvider[];
    cache: SearchResultCache;
    competitorPricing?: CompetitorPricing;
  }) {}

  async execute(
    criteria: HotelSearchCriteria,
    pageRequest: HotelSearchPageRequest,
    progress?: SearchProgress,
  ): Promise<HotelSearchPage> {
    const search = await this.getFullSearch(criteria, pageRequest, progress);
    return this.toPage(search, pageRequest);
  }

  private toPage(
    search: { result: CachedSearchResult; cacheHit: boolean },
    pageRequest: HotelSearchPageRequest,
  ): HotelSearchPage {
    const sortedByPrice = HotelSearch.sort(search.result.hotels, "price");
    const sortedHotels = pageRequest.sort === "price"
      ? sortedByPrice
      : HotelSearch.sort(search.result.hotels, pageRequest.sort);
    const total = sortedHotels.length;
    const pageEnd = pageRequest.offset + pageRequest.limit;
    const hasMore = pageEnd < total;

    return {
      snapshotId: search.result.snapshotId,
      hotels: sortedHotels.slice(pageRequest.offset, pageEnd),
      priceHighlights: sortedByPrice.slice(0, 12),
      sources: search.result.sources,
      partial: search.result.partial,
      cacheHit: search.cacheHit,
      total,
      offset: pageRequest.offset,
      limit: pageRequest.limit,
      hasMore,
      nextOffset: hasMore ? pageEnd : null,
      sort: pageRequest.sort,
    };
  }

  private async lookupPrices(ids: string[], criteria: HotelSearchCriteria) {
    if (!this.dependencies.competitorPricing || ids.length === 0) return new Map<string, CompetitorPrice>();
    try {
      const quotes = await this.dependencies.competitorPricing.findPrices(ids, criteria);
      return new Map(quotes.map((quote) => [quote.internalProductId, quote]));
    } catch (error) {
      console.warn("Competitor pricing lookup failed. Using supplier prices.", error);
      return new Map<string, CompetitorPrice>();
    }
  }

  private async getFullSearch(
    criteria: HotelSearchCriteria,
    pageRequest: HotelSearchPageRequest,
    progress?: SearchProgress,
  ): Promise<{
    result: CachedSearchResult;
    cacheHit: boolean;
  }> {
    const { snapshotId } = pageRequest;
    progress?.signal.throwIfAborted();
    const cacheKey = criteria.toCacheKey();
    const cached = this.dependencies.cache.get(snapshotId ? `snapshot:${cacheKey}:${snapshotId}` : cacheKey);
    if (cached) return { result: cached, cacheHit: true };

    if (snapshotId) throw new SearchSnapshotExpiredError("Search results expired. Run the search again.");

    const batches = this.dependencies.providers.map(({ provider }) => ({
      provider,
      status: "checking" as SupplierProgress,
      products: new Map<string, SupplierHotelRecord>(),
    }));
    const quoteCache = new Map<string, Promise<CompetitorPrice | undefined>>();

    const collect = (): CachedSearchResult => ({
      hotels: HotelSearch.aggregate(
        batches.flatMap(({ products }) => [...products.values()]),
        criteria.stayPeriod,
      ),
      sources: batches.map(({ provider, status }) => ({
        provider,
        status: status === "unavailable" ? "unavailable" : "available",
      })),
      partial: batches.some(({ status }) => status === "unavailable"),
    });

    const publish = () => {
      if (!progress) return;
      const page = this.toPage({ result: collect(), cacheHit: false }, pageRequest);
      progress.preview(
        { ...page, hasMore: false, nextOffset: null },
        batches.map(({ provider, status }) => ({ provider, status })),
      );
    };

    await Promise.all(this.dependencies.providers.map(async (provider, index) => {
      const batch = batches[index];
      let offset: number | null = 0;
      while (offset !== null) {
        progress?.signal.throwIfAborted();
        let page;
        try {
          page = await provider.search(criteria, offset);
          if (page.nextOffset !== null &&
              (!Number.isSafeInteger(page.nextOffset) || page.nextOffset <= offset)) {
            throw new Error("Supplier pagination did not advance.");
          }
        } catch {
          progress?.signal.throwIfAborted();
          batch.status = "unavailable";
          publish();
          return;
        }
        progress?.signal.throwIfAborted();

        let products = page.products;
        if (progress) {
          const ids = [...new Set(products.map(({ internalProductId }) => internalProductId))]
            .filter((id) => !quoteCache.has(id));
          if (ids.length > 0) {
            const lookup = this.lookupPrices(ids, criteria);
            for (const id of ids) quoteCache.set(id, lookup.then((quotes) => quotes.get(id)));
          }
          products = await Promise.all(products.map(async (product) =>
            matchCompetitorPrice(product, await quoteCache.get(product.internalProductId)),
          ));
          progress.signal.throwIfAborted();
        }

        for (const product of products) batch.products.set(product.providerProductId, product);
        offset = page.nextOffset;
        if (offset === null) batch.status = "complete";
        publish();
      }
    }));

    if (batches.every(({ status, products }) => status === "unavailable" && products.size === 0)) {
      throw new AllProvidersUnavailableError(batches.map(({ provider }) => ({ provider, status: "unavailable" })));
    }

    if (!progress) {
      const ids = [...new Set(batches.flatMap(({ products }) =>
        [...products.values()].map(({ internalProductId }) => internalProductId),
      ))];
      const quotes = await this.lookupPrices(ids, criteria);
      for (const { products } of batches) {
        for (const [id, product] of products) {
          products.set(id, matchCompetitorPrice(product, quotes.get(product.internalProductId)));
        }
      }
    }

    progress?.signal.throwIfAborted();
    const result = { ...collect(), snapshotId: randomUUID() };
    this.dependencies.cache.set(cacheKey, result, result.partial ? PARTIAL_CACHE_TTL_MS : SEARCH_CACHE_TTL_MS);
    this.dependencies.cache.set(`snapshot:${cacheKey}:${result.snapshotId}`, result, SEARCH_CACHE_TTL_MS);
    return { result, cacheHit: false };
  }
}
