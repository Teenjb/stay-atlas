import type { CachedSearchResult, SearchResultCache } from "../../application/ports";
import { MemoryTtlCache } from "./memory-ttl-cache";

export class MemorySearchResultCache implements SearchResultCache {
  private readonly cache: MemoryTtlCache<CachedSearchResult>;

  constructor(now: () => number = Date.now) {
    this.cache = new MemoryTtlCache(now);
  }

  get(key: string): CachedSearchResult | undefined {
    return this.cache.get(key);
  }

  set(key: string, value: CachedSearchResult, ttlMs: number): void {
    this.cache.set(key, value, ttlMs);
  }
}
