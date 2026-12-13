import { SearchHotels } from "../application/search-hotels";
import { MemorySearchResultCache } from "./cache/memory-search-result-cache";
import { createMockCompetitorPricing } from "./mock/competitor-pricing";
import { defaultProviders } from "./mock/providers";

export function configureHotelSearch() {
  return new SearchHotels({
    providers: defaultProviders,
    competitorPricing: createMockCompetitorPricing(),
    cache: new MemorySearchResultCache(),
  });
}

export const hotelSearch = configureHotelSearch();
