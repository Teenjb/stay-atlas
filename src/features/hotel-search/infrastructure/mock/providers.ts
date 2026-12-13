import { getMockCatalog, PROVIDER_CONFIG } from "./catalog";
import { SlidingWindowRateLimiter } from "./rate-limiter";
import type { HotelProvider, SupplierSearchPage } from "../../application/ports";
import type { HotelSearchCriteria, ProviderName } from "../../domain/value-objects";

const limiters: Record<ProviderName, SlidingWindowRateLimiter> = {
  "service-a": new SlidingWindowRateLimiter(
    PROVIDER_CONFIG["service-a"].maxRequestsPerSecond,
  ),
  "service-b": new SlidingWindowRateLimiter(
    PROVIDER_CONFIG["service-b"].maxRequestsPerSecond,
  ),
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createMockProvider(
  provider: ProviderName,
  options: { latencyMs?: number; limiter?: SlidingWindowRateLimiter } = {},
): HotelProvider {
  const config = PROVIDER_CONFIG[provider];
  const limiter = options.limiter ?? limiters[provider];
  const latencyMs = options.latencyMs ?? config.latencyMs;

  return {
    provider,
    async search(criteria: HotelSearchCriteria, offset = 0): Promise<SupplierSearchPage> {
      await limiter.acquire();
      await delay(latencyMs);

      const destination = criteria.destination.trim().toLocaleLowerCase();
      const matches = getMockCatalog(provider)
        .filter(
          (product) =>
            product.city.toLocaleLowerCase() === destination &&
            product.maxGuests >= criteria.guests,
        );
      const end = offset + config.maxProductsPerCall;
      return {
        products: matches.slice(offset, end),
        nextOffset: end < matches.length ? end : null,
      };
    },
  };
}

export const defaultProviders: HotelProvider[] = [
  createMockProvider("service-a"),
  createMockProvider("service-b"),
];
