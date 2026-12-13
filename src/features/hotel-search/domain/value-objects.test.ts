import { describe, expect, it } from "vitest";
import {
  HotelId,
  HotelSearchCriteria,
  Money,
  ProviderProductId,
  StayPeriod,
} from "./value-objects";

describe("hotel search domain value objects", () => {
  it("creates valid criteria and calculates the stay length", () => {
    const criteria = HotelSearchCriteria.create({
      destination: " Kyoto ",
      checkIn: "2026-12-18",
      checkOut: "2026-12-21",
      guests: 2,
    });

    expect(criteria.destination).toBe("Kyoto");
    expect(criteria.stayPeriod.nights).toBe(3);
  });

  it("rejects invalid stay periods and guest counts", () => {
    expect(() => StayPeriod.create("2026-12-20", "2026-12-20")).toThrow();
    expect(() => StayPeriod.create("2026-02-30", "2026-03-02")).toThrow();
    expect(() => HotelSearchCriteria.create({
      destination: "Kyoto",
      checkIn: "2026-12-18",
      checkOut: "2026-12-21",
      guests: 0,
    })).toThrow();
  });

  it("keeps canonical hotel and provider product identities distinct", () => {
    expect(HotelId.from("Lantern House", "Kyoto").value)
      .toBe("hotel-Kyoto-Lantern%20House");
    expect(ProviderProductId.create("service-a", "product-a", "internal-a")).toMatchObject({
      providerProductId: "product-a",
      internalProductId: "internal-a",
    });
  });

  it("validates monetary values and calculates total stay price", () => {
    const nightlyRate = Money.create(18_000, "JPY");
    expect(nightlyRate.multiply(3)).toMatchObject({ amount: 54_000, currency: "JPY" });
    expect(() => Money.create(-1, "JPY")).toThrow();
  });
});
