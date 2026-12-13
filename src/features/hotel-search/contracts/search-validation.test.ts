import { describe, expect, it } from "vitest";
import { parseHotelSearchParams, parseHotelSearchPageRequest } from "./search-validation";

describe("hotel search request contracts", () => {
  it("parses search strings into validated domain criteria", () => {
    const criteria = parseHotelSearchParams({
      destination: " Kyoto ",
      checkIn: "2026-12-18",
      checkOut: "2026-12-21",
      guests: "2",
    });

    expect(criteria.destination).toBe("Kyoto");
    expect(criteria.stayPeriod.nights).toBe(3);
  });

  it("preserves pagination defaults and rejects invalid values", () => {
    expect(parseHotelSearchPageRequest({})).toEqual({ offset: 0, limit: 8, sort: "price" });
    expect(() => parseHotelSearchPageRequest({ limit: "51" })).toThrow("Limit must be between 1 and 50.");
  });
});
