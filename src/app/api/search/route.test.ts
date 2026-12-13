import { beforeEach, describe, expect, it, vi } from "vitest";
import { AllProvidersUnavailableError } from "@/features/hotel-search/application/search-hotels";
import { hotelSearch } from "@/features/hotel-search/infrastructure/configure-search";
import { GET } from "./route";

vi.mock("@/features/hotel-search/infrastructure/configure-search", () => ({
  hotelSearch: { execute: vi.fn() },
}));

const executeMock = vi.mocked(hotelSearch.execute);

describe("GET /api/search", () => {
  beforeEach(() => {
    executeMock.mockReset();
  });

  it("rejects missing or invalid search fields", async () => {
    const response = await GET(
      new Request("http://localhost/api/search?destination=Kyoto"),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: "Enter valid check-in and check-out dates.",
    });
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("returns the default first page and cache status for a valid search", async () => {
    executeMock.mockResolvedValue({
      hotels: [],
      priceHighlights: [],
      sources: [
        { provider: "service-a", status: "available" },
        { provider: "service-b", status: "available" },
      ],
      partial: false,
      cacheHit: true,
      total: 0,
      offset: 0,
      limit: 8,
      hasMore: false,
      nextOffset: null,
      sort: "price",
    });

    const response = await GET(
      new Request(
        "http://localhost/api/search?destination=Kyoto&checkIn=2026-12-18&checkOut=2026-12-21&guests=2",
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("x-cache")).toBe("HIT");
    expect(await response.json()).toMatchObject({
      partial: false,
      hotels: [],
      total: 0,
      offset: 0,
      limit: 8,
      hasMore: false,
      nextOffset: null,
    });
    expect(executeMock).toHaveBeenCalledWith(
      expect.objectContaining({ destination: "Kyoto", guests: 2 }),
      { offset: 0, limit: 8, sort: "price" },
    );
  });

  it("accepts explicit offset, limit, and rating sort", async () => {
    executeMock.mockResolvedValue({
      hotels: [],
      priceHighlights: [],
      sources: [
        { provider: "service-a", status: "available" },
        { provider: "service-b", status: "available" },
      ],
      partial: false,
      cacheHit: false,
      total: 12,
      offset: 8,
      limit: 4,
      hasMore: false,
      nextOffset: null,
      sort: "rating",
    });

    const response = await GET(
      new Request(
        "http://localhost/api/search?destination=Kyoto&checkIn=2026-12-18&checkOut=2026-12-21&guests=2&offset=8&limit=4&sort=rating",
      ),
    );

    expect(response.status).toBe(200);
    expect(executeMock).toHaveBeenCalledWith(
      expect.objectContaining({ destination: "Kyoto", guests: 2 }),
      { offset: 8, limit: 4, sort: "rating" },
    );
  });

  it.each([
    ["offset=-1", "Offset must be a nonnegative integer."],
    ["offset=1.5", "Offset must be a nonnegative integer."],
    ["offset=9007199254740992", "Offset must be a nonnegative integer."],
    ["limit=-1", "Limit must be between 1 and 50."],
    ["limit=0", "Limit must be between 1 and 50."],
    ["limit=51", "Limit must be between 1 and 50."],
    ["sort=unknown", "Sort must be price or rating."],
  ])("rejects invalid pagination input %s", async (query, error) => {
    const response = await GET(
      new Request(
        `http://localhost/api/search?destination=Kyoto&checkIn=2026-12-18&checkOut=2026-12-21&guests=2&${query}`,
      ),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error });
    expect(executeMock).not.toHaveBeenCalled();
  });

  it("returns a service error when both providers are unavailable", async () => {
    executeMock.mockRejectedValue(
      new AllProvidersUnavailableError([
        { provider: "service-a", status: "unavailable" },
        { provider: "service-b", status: "unavailable" },
      ]),
    );

    const response = await GET(
      new Request(
        "http://localhost/api/search?destination=Kyoto&checkIn=2026-12-18&checkOut=2026-12-21&guests=2",
      ),
    );

    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({
      error: expect.stringContaining("Both hotel providers are unavailable"),
      sources: [
        { provider: "service-a", status: "unavailable" },
        { provider: "service-b", status: "unavailable" },
      ],
    });
  });
});
