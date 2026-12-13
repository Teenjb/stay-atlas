# Hotel Search Architecture

Stay Atlas is a modular monolith with one bounded context: **Hotel Search**. The modules are organized by feature and responsibility under `src/features/hotel-search/`.

```text
HTTP route ──> request contracts ──> SearchHotels use case ──> domain model
     │                                     │                       ▲
     │                                     ├── HotelProvider port ─┤
     │                                     └── SearchResultCache port
     │                                              ▲
     └── response mapper <── application result    │
                                      infrastructure adapters
```

## Module responsibilities

- **Domain** (`domain/`) contains `Hotel`, its provider offers, search criteria, stay period, IDs, money, hotel aggregation, and ranking. It has no imports from Next.js, application, infrastructure, or API contracts.
- **Application** (`application/`) contains the `SearchHotels` use case and the `HotelProvider` and `SearchResultCache` ports. It coordinates concurrent supplier calls, partial failures, full-result caching, sorting, and pagination.
- **Infrastructure** (`infrastructure/`) implements the ports with deterministic mock providers, configured latency and rate limits, and the in-memory TTL cache. `configure-search.ts` is the composition root.
- **Contracts and adapters** (`contracts/` and `src/app/api/search/`) validate HTTP query parameters and map domain values into the existing JSON response. The frontend consumes contract types only.

## Hotel identity and provider facts

Hotels merge only when supplier hotel name and city match exactly. `HotelId` is the stable canonical hotel identity; each offer separately retains the supplier product ID and aggregator product ID. Offers carry stay-total and nightly `Money` values.

For matching records, the aggregate uses a review-count-weighted rating, sums review counts, unions amenities, and keeps the highest guest capacity. When all review counts are zero, rating is the arithmetic mean. Supplier A supplies country when present; otherwise the first supplier record does. Provider offers remain separate and are sorted by stay total.

## Dependency rule

Dependencies point inward: infrastructure implements application ports, application uses the domain, and the domain stands alone. The Next route may import the composition root to wire the concrete application instance, but domain and application modules do not import Next.js or infrastructure implementations.
