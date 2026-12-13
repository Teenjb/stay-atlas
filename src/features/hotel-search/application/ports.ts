import type { Hotel, SupplierHotelRecord } from "../domain/hotel";
import type { HotelSearchCriteria, ProviderName } from "../domain/value-objects";

import type { CompetitorPrice } from "../domain/competitor-pricing";

export interface CompetitorPricing {
  /** Returns comparable nightly quotes for the requested stay and mapped products. */
  findPrices(
    internalProductIds: readonly string[],
    criteria: HotelSearchCriteria,
  ): Promise<readonly CompetitorPrice[]>;
}

export interface SupplierSearchPage {
  products: readonly SupplierHotelRecord[];
  nextOffset: number | null;
}

export interface HotelProvider {
  readonly provider: ProviderName;
  search(criteria: HotelSearchCriteria, offset?: number): Promise<SupplierSearchPage>;
}

export interface ProviderSourceStatus {
  provider: ProviderName;
  status: "available" | "unavailable";
}

export interface CachedSearchResult {
  snapshotId?: string;
  hotels: Hotel[];
  sources: ProviderSourceStatus[];
  partial: boolean;
}

export interface SearchResultCache {
  get(key: string): CachedSearchResult | undefined;
  set(key: string, value: CachedSearchResult, ttlMs: number): void;
}
