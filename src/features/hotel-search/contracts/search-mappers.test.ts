import { describe, expect, it } from "vitest";
import { Hotel } from "../domain/hotel";
import { StayPeriod } from "../domain/value-objects";
import { toSearchPageResponse } from "./search-mappers";
import type { HotelSearchPage } from "../application/search-hotels";

describe("search API mapper", () => {
  it("maps domain values into the existing JSON contract", () => {
    const hotel = Hotel.fromSupplierRecord({
      provider: "service-a",
      providerProductId: "supplier-id",
      internalProductId: "internal-id",
      name: "Lantern House",
      city: "Kyoto",
      country: "Japan",
      rating: 4.5,
      reviewCount: 20,
      maxGuests: 4,
      nightlyPrice: 18_000,
      currency: "JPY",
      amenities: ["Wi-Fi"],
    }, StayPeriod.create("2026-12-18", "2026-12-21"));
    const page: HotelSearchPage = {
      hotels: [hotel],
      priceHighlights: [hotel],
      sources: [{ provider: "service-a", status: "available" }],
      partial: false,
      cacheHit: false,
      total: 1,
      offset: 0,
      limit: 8,
      hasMore: false,
      nextOffset: null,
      sort: "price",
    };

    expect(toSearchPageResponse(page)).toMatchObject({
      hotels: [{
        hotelId: "hotel-Kyoto-Lantern%20House",
        offers: [{
          provider: "service-a",
          providerLabel: "Supplier A",
          providerProductId: "supplier-id",
          internalProductId: "internal-id",
          nightlyPrice: 18_000,
          totalStayPrice: 54_000,
          currency: "JPY",
        }],
      }],
      sources: [{ provider: "service-a", status: "available" }],
      total: 1,
      hasMore: false,
    });
  });
});
