import { describe, expect, it } from "vitest";
import { Hotel } from "./hotel";
import { StayPeriod } from "./value-objects";
import type { SupplierHotelRecord } from "./hotel";

const record = (
  provider: "service-a" | "service-b",
  providerProductId: string,
  facts: Partial<SupplierHotelRecord> = {},
): SupplierHotelRecord => ({
  provider,
  providerProductId,
  internalProductId: `${provider}-internal-${providerProductId}`,
  name: "Lantern House",
  city: "Kyoto",
  country: "Japan",
  rating: 4,
  reviewCount: 100,
  maxGuests: 4,
  nightlyPrice: 18_000,
  currency: "JPY",
  amenities: ["Wi-Fi"],
  ...facts,
});

describe("Hotel aggregate", () => {
  it("uses a stable canonical hotel ID and keeps provider product IDs on offers", () => {
    const hotel = Hotel.fromSupplierRecord(record("service-a", "external-a"), StayPeriod.create("2026-12-18", "2026-12-21"));
    const snapshot = hotel.toSnapshot();

    expect(snapshot.hotelId).toBe("hotel-Kyoto-Lantern%20House");
    expect(snapshot.offers[0]).toMatchObject({
      providerProductId: "external-a",
      internalProductId: "service-a-internal-external-a",
      totalStayPrice: { amount: 54_000, currency: "JPY" },
    });
  });

  it("combines provider facts using the selected domain policy", () => {
    const period = StayPeriod.create("2026-12-18", "2026-12-21");
    const hotel = Hotel.fromSupplierRecord(record("service-a", "external-a", {
      rating: 4,
      reviewCount: 100,
      amenities: ["Wi-Fi", "Breakfast"],
      maxGuests: 4,
    }), period);
    hotel.addSupplierRecord(record("service-b", "external-b", {
      rating: 5,
      reviewCount: 300,
      country: "Japan B",
      amenities: ["Breakfast", "Onsen"],
      maxGuests: 6,
    }), period);

    expect(hotel.toSnapshot()).toMatchObject({
      rating: 4.75,
      reviewCount: 400,
      maxGuests: 6,
      amenities: ["Wi-Fi", "Breakfast", "Onsen"],
      country: "Japan",
      offers: [{ provider: "service-a" }, { provider: "service-b" }],
    });
  });

  it("averages ratings when all supplier review counts are zero", () => {
    const period = StayPeriod.create("2026-12-18", "2026-12-21");
    const hotel = Hotel.fromSupplierRecord(record("service-a", "external-a", {
      rating: 3,
      reviewCount: 0,
    }), period);
    hotel.addSupplierRecord(record("service-b", "external-b", {
      rating: 5,
      reviewCount: 0,
    }), period);

    expect(hotel.rating).toBe(4);
    expect(hotel.reviewCount).toBe(0);
  });

  it("does not partially change the aggregate when a duplicate offer is rejected", () => {
    const period = StayPeriod.create("2026-12-18", "2026-12-21");
    const hotel = Hotel.fromSupplierRecord(record("service-a", "duplicate"), period);

    expect(() => hotel.addSupplierRecord(record("service-a", "duplicate", {
      rating: 5,
      reviewCount: 500,
    }), period)).toThrow("A provider product can only be added once to a hotel.");
    expect(hotel.rating).toBe(4);
    expect(hotel.reviewCount).toBe(100);
    expect(hotel.toSnapshot().offers).toHaveLength(1);
  });

  it("keeps two supplier products separate when exact identity fields differ", () => {
    const period = StayPeriod.create("2026-12-18", "2026-12-21");
    const first = Hotel.fromSupplierRecord(record("service-a", "a"), period);
    const second = Hotel.fromSupplierRecord(record("service-b", "b", { name: "lantern House" }), period);

    expect(first.hotelId.value).not.toBe(second.hotelId.value);
  });
});
