import { afterEach, describe, expect, it, vi } from "vitest";
import { createMockProvider } from "./providers";
import { SlidingWindowRateLimiter } from "./rate-limiter";
import { HotelSearchCriteria } from "../../domain/value-objects";

const params = HotelSearchCriteria.create({
  destination: "Kyoto",
  checkIn: "2026-12-18",
  checkOut: "2026-12-21",
  guests: 2,
});

describe("mock providers", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("waits five seconds for each provider call", async () => {
    vi.useFakeTimers();
    const provider = createMockProvider("service-a");
    let complete = false;

    const resultPromise = provider.search(params).then((result) => {
      complete = true;
      return result;
    });

    await vi.advanceTimersByTimeAsync(4_999);
    expect(complete).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect((await resultPromise).products).not.toHaveLength(0);
    expect(complete).toBe(true);
    vi.useRealTimers();
  });

  it("spaces requests so a provider is never called above its configured rate", async () => {
    vi.useFakeTimers();
    const limiter = new SlidingWindowRateLimiter(2);
    const startTimes: number[] = [];
    const baseTime = Date.now();
    const requests = Array.from({ length: 3 }, async () => {
      await limiter.acquire();
      startTimes.push(Date.now());
    });

    await Promise.resolve();
    expect(startTimes).toEqual([baseTime, baseTime]);
    await vi.advanceTimersByTimeAsync(1_000);
    await Promise.all(requests);

    expect(startTimes).toEqual([baseTime, baseTime, baseTime + 1_000]);
  });
});
