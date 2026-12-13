import type { Hotel } from "../domain/hotel";
import type { HotelSearchPage } from "../application/search-hotels";
import type { AggregatedHotelResponse, HotelSearchPageResponse } from "./search-contracts";

const PROVIDER_LABELS = {
  "service-a": "Supplier A",
  "service-b": "Supplier B",
} as const;

function mapHotel(hotel: Hotel): AggregatedHotelResponse {
  const view = hotel.toSnapshot();
  return {
    ...view,
    offers: view.offers.map((offer) => ({
      provider: offer.provider,
      providerLabel: PROVIDER_LABELS[offer.provider],
      providerProductId: offer.providerProductId,
      internalProductId: offer.internalProductId,
      nightlyPrice: offer.nightlyPrice.amount,
      totalStayPrice: offer.totalStayPrice.amount,
      currency: offer.nightlyPrice.currency,
    })),
  };
}

export function toSearchPageResponse(page: HotelSearchPage): HotelSearchPageResponse {
  return {
    ...(page.snapshotId ? { snapshotId: page.snapshotId } : {}),
    hotels: page.hotels.map(mapHotel),
    priceHighlights: page.priceHighlights.map(mapHotel),
    sources: page.sources,
    partial: page.partial,
    cacheHit: page.cacheHit,
    total: page.total,
    offset: page.offset,
    limit: page.limit,
    hasMore: page.hasMore,
    nextOffset: page.nextOffset,
    sort: page.sort,
  };
}
