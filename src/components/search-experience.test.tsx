import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SearchExperience, { DEFAULT_SEARCH } from "./search-experience";

const successfulSearch = {
  hotels: [
    {
      hotelId: "hotel-kyoto-lantern",
      name: "Lantern House",
      city: "Kyoto",
      country: "Japan",
      rating: 4.5,
      reviewCount: 120,
      maxGuests: 4,
      amenities: ["Free Wi-Fi", "Breakfast"],
      offers: [
        {
          provider: "service-b",
          providerLabel: "Supplier B",
          providerProductId: "b-1",
          internalProductId: "b-hotel-00001",
          nightlyPrice: 16_000,
          totalStayPrice: 48_000,
          currency: "JPY",
        },
      ],
    },
  ],
  priceHighlights: [],
  sources: [
    { provider: "service-a", status: "available" },
    { provider: "service-b", status: "available" },
  ],
  partial: false,
  cacheHit: false,
  total: 1,
  offset: 0,
  limit: 8,
  hasMore: false,
  nextOffset: null,
  sort: "price",
};

function hotel(name: string, id: string) {
  return {
    ...successfulSearch.hotels[0],
    hotelId: id,
    name,
  };
}

class TestIntersectionObserver {
  static instances: TestIntersectionObserver[] = [];
  private readonly callback: IntersectionObserverCallback;
  readonly observe = vi.fn();
  readonly disconnect = vi.fn();

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    TestIntersectionObserver.instances.push(this);
  }

  trigger() {
    this.callback(
      [{ isIntersecting: true, target: document.createElement("div") } as unknown as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

function jsonResponse(payload: unknown, ok = true) {
  return {
    ok,
    json: async () => payload,
  } as Response;
}

function lastFetchUrl(): string {
  return String(vi.mocked(fetch).mock.calls.at(-1)?.[0]);
}

describe("SearchExperience", () => {
  beforeEach(() => {
    TestIntersectionObserver.instances = [];
    vi.stubGlobal("fetch", vi.fn());
    vi.stubGlobal("IntersectionObserver", TestIntersectionObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads and displays grouped hotel offers", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse(successfulSearch));

    render(<SearchExperience />);

    expect(screen.getByRole("status")).toHaveTextContent("Checking both suppliers");
    expect(await screen.findByText("Lantern House")).toBeInTheDocument();
    expect(screen.getByText("¥48,000")).toBeInTheDocument();
    expect(screen.getByText("Synthetic supplier data")).toBeInTheDocument();
  });

  it("shows an unavailable-source message for partial results", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({
        ...successfulSearch,
        partial: true,
        sources: [
          { provider: "service-a", status: "unavailable" },
          { provider: "service-b", status: "available" },
        ],
      }),
    );

    render(<SearchExperience />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Supplier A is temporarily unavailable",
    );
    expect(screen.getByText("Lantern House")).toBeInTheDocument();
  });

  it("shows an empty state when there are no matching hotels", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({ ...successfulSearch, hotels: [], total: 0 }),
    );

    render(<SearchExperience />);

    expect(await screen.findByText("No stays found for this search"))
      .toBeInTheDocument();
  });

  it("shows an error and allows the traveler to try again", async () => {
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({
        error: "Both hotel providers are unavailable.",
        sources: [
          { provider: "service-a", status: "unavailable" },
          { provider: "service-b", status: "unavailable" },
        ],
      }, false),
    );

    render(<SearchExperience />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Both hotel providers are unavailable.",
    );
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    expect(screen.getAllByText("unavailable")).toHaveLength(2);
  });

  it("updates a provisional hotel in place and enables scrolling after completion", async () => {
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start(controller) { stream = controller; },
    });
    const encoder = new TextEncoder();
    const suppliers = [{ provider: "service-a", status: "checking" }];
    const preview = JSON.stringify({ type: "preview", page: successfulSearch, suppliers });
    vi.mocked(fetch).mockResolvedValueOnce(new Response(body, {
      headers: { "Content-Type": "application/x-ndjson" },
    }));
    render(<SearchExperience />);

    stream.enqueue(encoder.encode(preview.slice(0, 20)));
    stream.enqueue(encoder.encode(preview.slice(20) + "\n"));
    expect(await screen.findByText(/Checking more offers/)).toBeInTheDocument();
    expect(screen.getByText("¥48,000")).toBeInTheDocument();
    expect(TestIntersectionObserver.instances).toHaveLength(0);

    const previous = successfulSearch.hotels[0];
    const updated = {
      ...successfulSearch,
      hotels: [{ ...previous, offers: [{ ...previous.offers[0], totalStayPrice: 42_000 }] }],
      total: 2,
    };
    stream.enqueue(encoder.encode(JSON.stringify({ type: "preview", page: updated, suppliers }) + "\n"));
    expect(await screen.findByText("¥42,000")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: "Lantern House" })).toHaveLength(1);

    stream.enqueue(encoder.encode(JSON.stringify({
      type: "complete",
      page: { ...updated, snapshotId: "final", hasMore: true, nextOffset: 1 },
    }) + "\n"));
    stream.close();
    await waitFor(() => expect(TestIntersectionObserver.instances).toHaveLength(1));
    expect(screen.queryByText(/Checking more offers/)).not.toBeInTheDocument();
  });

  it("keeps result labels tied to the last submitted stay while the form is edited", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse(successfulSearch));
    render(<SearchExperience />);

    await screen.findByText("Lantern House");
    fireEvent.change(screen.getByLabelText("Check-out"), {
      target: { value: "2026-12-20" },
    });

    expect(screen.getByText(/3 nights · 2 guests/)).toHaveTextContent("1 matched hotels");
    expect(screen.getByText(/LOWEST TOTAL · 3 NIGHTS/)).toBeInTheDocument();
    expect(screen.getByText("¥48,000")).toBeInTheDocument();
  });

  it("submits edited destination, dates, and guest count", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse(successfulSearch));
    render(<SearchExperience />);

    await screen.findByText("Lantern House");
    fireEvent.change(screen.getByLabelText("Destination"), {
      target: { value: "Osaka" },
    });
    fireEvent.change(screen.getByLabelText("Check-in"), {
      target: { value: "2026-12-19" },
    });
    fireEvent.change(screen.getByLabelText("Guests"), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search stays" }));

    await waitFor(() => {
      expect(lastFetchUrl()).toContain("destination=Osaka");
    });
    expect(lastFetchUrl()).toContain("checkIn=2026-12-19");
    expect(lastFetchUrl()).toContain("guests=3");
    expect(lastFetchUrl()).toContain("offset=0");
    expect(lastFetchUrl()).toContain("limit=8");
    expect(lastFetchUrl()).toContain("sort=price");
  });

  it("loads and appends the next page when the list sentinel enters view", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse({
        ...successfulSearch,
        total: 2,
        hasMore: true,
        nextOffset: 1,
      }))
      .mockResolvedValueOnce(jsonResponse({
        ...successfulSearch,
        hotels: [hotel("Cedar Ryokan", "hotel-cedar")],
        total: 2,
        offset: 1,
        hasMore: false,
        nextOffset: null,
      }));

    render(<SearchExperience />);
    expect(await screen.findByText("Lantern House")).toBeInTheDocument();
    TestIntersectionObserver.instances.at(-1)?.trigger();

    expect(await screen.findByText("Cedar Ryokan")).toBeInTheDocument();
    expect(lastFetchUrl()).toContain("offset=1");
    expect(screen.getByText("Lantern House")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("2 of 2 hotels loaded");
  });

  it("preserves loaded hotels and offers retry when a later page fails", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse({
        ...successfulSearch,
        total: 2,
        hasMore: true,
        nextOffset: 1,
      }))
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce(jsonResponse({
        ...successfulSearch,
        hotels: [hotel("Cedar Ryokan", "hotel-cedar")],
        total: 2,
        offset: 1,
        hasMore: false,
        nextOffset: null,
      }));

    render(<SearchExperience />);
    expect(await screen.findByText("Lantern House")).toBeInTheDocument();
    TestIntersectionObserver.instances.at(-1)?.trigger();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load more hotels");
    expect(screen.getByText("Lantern House")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry loading hotels" }));
    expect(await screen.findByText("Cedar Ryokan")).toBeInTheDocument();
    expect(screen.getByText("Lantern House")).toBeInTheDocument();
  });

  it("restarts pagination from offset zero when sort changes", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse({
        ...successfulSearch,
        total: 2,
        hasMore: true,
        nextOffset: 1,
      }))
      .mockResolvedValueOnce(jsonResponse({
        ...successfulSearch,
        hotels: [hotel("Top Rated Inn", "hotel-top-rated")],
        total: 2,
        hasMore: true,
        nextOffset: 1,
        sort: "rating",
      }));

    render(<SearchExperience />);
    expect(await screen.findByText("Lantern House")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Sort results"), {
      target: { value: "rating" },
    });

    expect(await screen.findByText("Top Rated Inn")).toBeInTheDocument();
    const topRatedRow = screen.getByText("Top Rated Inn").closest("article");
    expect(topRatedRow).toHaveTextContent("Top rated");
    expect(topRatedRow).not.toHaveTextContent("Best total");
    expect(screen.queryByText("Lantern House")).not.toBeInTheDocument();
    expect(lastFetchUrl()).toContain("offset=0");
    expect(lastFetchUrl()).toContain("sort=rating");
  });

  it("starts with the approved demonstration search values", () => {
    expect(DEFAULT_SEARCH).toEqual({
      destination: "Kyoto",
      checkIn: "2026-12-18",
      checkOut: "2026-12-21",
      guests: 2,
    });
  });
});
