import { describe, expect, it } from "vitest";
import { HotelSearch } from "./hotel-search";
import { HotelSearchCriteria } from "./value-objects";
import type { SupplierHotelRecord } from "./hotel";

const criteria = HotelSearchCriteria.create({
  destination: "Kyoto",
  checkIn: "2026-12-18",
  checkOut: "2026-12-21",
  guests: 2,
});

const record = (
  provider: "service-a" | "service-b",
  id: string,
  name: string,
  price: number,
  rating: number,
  city = "Kyoto",
): SupplierHotelRecord => ({
  provider,
  providerProductId: `${provider}-${id}`,
  internalProductId: `internal-${provider}-${id}`,
  name,
  city,
  country: "Japan",
  rating,
  reviewCount: 10,
  maxGuests: 4,
  nightlyPrice: price,
  currency: "JPY",
  amenities: [],
});

describe("HotelSearch domain service", () => {
  it("aggregates exact name-and-city matches and keeps mismatches separate", () => {
    const hotels = HotelSearch.aggregate([
      record("service-a", "1", "Lantern House", 18_000, 4),
      record("service-b", "2", "Lantern House", 17_000, 5),
      record("service-b", "3", "lantern House", 16_000, 4),
      record("service-b", "4", "Lantern House", 16_000, 4, "Osaka"),
    ], criteria.stayPeriod);

    expect(hotels).toHaveLength(3);
    expect(hotels.find((hotel) => hotel.name === "Lantern House" && hotel.city === "Kyoto")?.toSnapshot().offers).toHaveLength(2);
  });

  it("sorts globally by lowest offer or rating with a stable hotel ID tie-breaker", () => {
    const hotels = HotelSearch.aggregate([
      record("service-a", "1", "Cedar House", 12_000, 4.8),
      record("service-a", "2", "Alder House", 10_000, 4.8),
      record("service-a", "3", "Birch House", 10_000, 4.6),
    ], criteria.stayPeriod);

    expect(HotelSearch.sort(hotels, "price").map((hotel) => hotel.name)).toEqual([
      "Alder House", "Birch House", "Cedar House",
    ]);
    expect(HotelSearch.sort(hotels, "rating").map((hotel) => hotel.name)).toEqual([
      "Alder House", "Cedar House", "Birch House",
    ]);
  });
});
