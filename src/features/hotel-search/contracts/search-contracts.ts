export type ProviderName = "service-a" | "service-b";

export interface HotelSearchParams {
  destination: string;
  checkIn: string;
  checkOut: string;
  guests: number;
}

export interface HotelOfferResponse {
  provider: ProviderName;
  providerLabel: string;
  providerProductId: string;
  internalProductId: string;
  nightlyPrice: number;
  totalStayPrice: number;
  currency: string;
}

export interface AggregatedHotelResponse {
  hotelId: string;
  name: string;
  city: string;
  country: string;
  rating: number;
  reviewCount: number;
  maxGuests: number;
  amenities: string[];
  offers: HotelOfferResponse[];
}

export interface ProviderSourceStatusResponse {
  provider: ProviderName;
  status: "available" | "unavailable";
}

export type HotelSearchSort = "price" | "rating";

export interface HotelSearchPageRequest {
  offset: number;
  limit: number;
  sort: HotelSearchSort;
}

export interface HotelSearchPageResponse {
  snapshotId?: string;
  hotels: AggregatedHotelResponse[];
  priceHighlights: AggregatedHotelResponse[];
  sources: ProviderSourceStatusResponse[];
  partial: boolean;
  cacheHit: boolean;
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  nextOffset: number | null;
  sort: HotelSearchSort;
}

export interface HotelSearchErrorResponse {
  error: string;
  sources?: ProviderSourceStatusResponse[];
}

export interface SearchSupplierProgress {
  provider: ProviderName;
  status: "checking" | "complete" | "unavailable";
}

export type HotelSearchStreamEvent =
  | { type: "preview"; page: HotelSearchPageResponse; suppliers: SearchSupplierProgress[] }
  | { type: "complete"; page: HotelSearchPageResponse }
  | ({ type: "error" } & HotelSearchErrorResponse);
