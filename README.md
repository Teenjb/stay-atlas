# Stay Atlas

A local hotel-search demo that polls two synthetic supplier catalogs, combines offers for exact hotel-name and city matches, and caches each search for 15 minutes.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The first search polls both providers concurrently and takes about one second. Search results are held in an in-process cache and clear when the server restarts.

## Search API

```text
GET /api/search?destination=Kyoto&checkIn=2026-12-18&checkOut=2026-12-21&guests=2
```

Optional paging and ordering parameters are `offset` (default `0`), `limit` (default `8`, range `1`–`50`), and `sort` (`price` by default, or `rating`). The `hotels` array contains that page; the response also includes `total`, `hasMore`, and `nextOffset`. Results are sorted across the complete search before the requested page is sliced. `priceHighlights` contains the twelve lowest-price hotels for the price constellation even when `sort=rating`.

The response also contains merged hotel offers, stable internal product IDs, source availability, and a `cacheHit` flag. `X-Cache` is `HIT` or `MISS`; the first page may poll providers, while later pages reuse the 15-minute cached aggregate. Invalid input returns `400`; when both providers fail, the route returns `502`.

## Synthetic providers

| Provider | Catalog | Response latency | Maximum request rate |
| --- | ---: | ---: | ---: |
| Supplier A | 5,000 products | 1 second | 500 requests/second |
| Supplier B | 3,500 products | 1 second | 200 requests/second |

The seeded catalogs share 1,000 hotel identities so the aggregator can demonstrate merging while keeping a distinct internal product ID per supplier listing. Prices and listings are synthetic JPY examples; there is no booking flow or connection to real suppliers.

## Architecture

The app is organized as a Hotel Search bounded context with domain, application, infrastructure, and API contract boundaries. See [docs/architecture.md](docs/architecture.md) for module responsibilities, dependencies, and hotel merge rules.

See [the search approach guide](docs/search-approach.md) for the streaming flowchart, competitor pricing, and cached pagination.

## Checks

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```
