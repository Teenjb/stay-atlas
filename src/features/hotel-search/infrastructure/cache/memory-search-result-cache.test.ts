import { describe, expect, it } from "vitest";
import { MemorySearchResultCache } from "./memory-search-result-cache";

describe("MemorySearchResultCache", () => {
  it("returns cached results until their TTL expires", () => {
    let now = 1_000;
    const cache = new MemorySearchResultCache(() => now);
    const result = { hotels: [], sources: [], partial: false };
    cache.set("criteria", result, 100);

    expect(cache.get("criteria")).toBe(result);
    now += 101;
    expect(cache.get("criteria")).toBeUndefined();
  });
});
