import { describe, expect, it } from "vitest";
import { matchCompetitorPrice } from "./competitor-pricing";
import type { SupplierHotelRecord } from "./hotel";

const product: SupplierHotelRecord = {
  provider: "service-a", providerProductId: "source-id", internalProductId: "internal-id",
  name: "Lantern House", city: "Kyoto", country: "Japan", rating: 4, reviewCount: 10,
  maxGuests: 2, nightlyPrice: 10_000, currency: "JPY", amenities: [],
};

const quote = {
  internalProductId: product.internalProductId,
  ourNightlyPrice: 11_000,
  competitorNightlyPrice: 9_000,
  currency: "JPY",
};

describe("competitor price matching", () => {
  it("uses the lower nightly price without changing the original offer", () => {
    expect(matchCompetitorPrice(product, quote).nightlyPrice).toBe(9_000);
    expect(product.nightlyPrice).toBe(10_000);
  });

  it.each([
    undefined,
    { ...quote, internalProductId: "other-id" },
    { ...quote, currency: "USD" },
    { ...quote, competitorNightlyPrice: 10_000 },
    { ...quote, competitorNightlyPrice: 12_000 },
    { ...quote, competitorNightlyPrice: NaN },
    { ...quote, competitorNightlyPrice: -1 },
    { ...quote, competitorNightlyPrice: 0 },
  ])("keeps the supplier price for an ineligible quote (%j)", (candidate) => {
    expect(matchCompetitorPrice(product, candidate)).toBe(product);
  });
});
