# Stay Atlas search approach

Stay Atlas uses **progressive federated search**. One hotel search fans out to two supplier adapters. The aggregator fetches matching products in batches, applies competitor pricing, and merges offers into a ranked hotel list. The browser sees provisional results as batches arrive, then scrolls through a fixed snapshot once supplier work ends.

## Architecture

| Layer | Responsibility |
| --- | --- |
| Browser | Submits search criteria, renders streamed previews, and requests additional pages from the final snapshot. |
| HTTP and contracts | `GET /api/search/stream` sends newline-delimited JSON events (`preview`, `complete`, or `error`). `GET /api/search` returns paginated JSON and accepts the final `snapshotId`. |
| Application | `SearchHotels` coordinates supplier pagination, competitor quote lookups, progress, failures, and caching through ports. |
| Domain | Matches hotels by exact name and city, keeps each supplier offer distinct, applies the price rule, calculates stay totals, and ranks hotels. |
| Infrastructure | Supplies the mock catalogs, simulated delays and rate limits, mock competitor table, and process-local TTL cache. |

These layers form one Hotel Search bounded context in the Next.js app. The domain is independent of HTTP and storage. The application depends on the domain and its own ports, which infrastructure implements. See [Hotel Search Architecture](architecture.md) for the aggregate and identity rules.

## Search flow

```mermaid
flowchart TD
    Start["Page opens or user submits a search"] --> Stream["GET /api/search/stream"]
    Stream --> Cache{"Cached result for these criteria?"}
    Cache -->|Yes| Complete["Send complete event and snapshot ID"]
    Cache -->|No| A["Supplier A fetches matching batches"]
    Cache -->|No| B["Supplier B fetches matching batches"]
    A --> Batch["Process each returned batch"]
    B --> Batch
    Batch --> Price["Look up competitor quotes by internal product ID"]
    Price --> Merge["Merge offers and rank hotels seen so far"]
    Merge --> Preview["Stream a provisional page of up to 8 hotels"]
    Preview --> Pending{"Any supplier still running?"}
    Pending -->|Yes| Wait["Keep preview visible and wait for the next batch or supplier outcome"]
    Wait --> Batch
    Pending -->|No| Failed{"All suppliers failed and no offers were retained?"}
    Failed -->|Yes| Error["Send error event"]
    Failed -->|No| Snapshot["Cache the final ranking and supplier outcomes"]
    Snapshot --> Complete
    Complete --> Scroll["Infinite scroll requests the next page with snapshotId"]
    Scroll --> Page["GET /api/search returns a slice of the same snapshot"]
```

1. **Start or reuse the search.** Opening the page runs the default search. Editing the form starts a new search when submitted. The cache key is the normalized destination, check-in, check-out, and guest count. Sort changes can reuse the same cached hotel set.
2. **Fetch and price batches.** Both suppliers start in parallel. Each call simulates a 5-second delay, with up to 500 matches per call from Supplier A or 200 from Supplier B. The aggregator follows each supplier's next offset automatically until exhausted. It matches competitor quotes to each offer's `internalProductId` and uses the lower valid same-currency nightly quote. The effective nightly price determines the full-stay total.
3. **Publish provisional results.** The stream refreshes the top 8 using the selected sort and currently known offers. A later offer can lower a hotel's displayed total or move it in the list. The canonical hotel ID keeps it on one card.
4. **Finalize and paginate.** When all suppliers finish or fail, the aggregator caches the resulting hotel set and returns a snapshot ID. Infinite scroll requests 8 more hotels at a time using that ID. If the snapshot expires, the app offers to rerun the search.

## Cache and failure behavior

| Situation | Behavior |
| --- | --- |
| Complete search | Reusable by matching criteria for 15 minutes. |
| Partial supplier failure | Retain batches already received. Reuse the partial result for 30 seconds, while an active scroll session can use its original snapshot for up to 15 minutes. |
| All suppliers fail before yielding offers | Send a search error. |
| Competitor lookup fails | Log the failure and use supplier prices. |
| Server restart | Clear the in-memory search cache. |

The first preview can arrive as soon as a supplier responds and its prices are processed. When both suppliers finish nearly together, the preview and final result may appear at almost the same time. Preview streaming reduces the wait when supplier responses are staggered, while snapshot pagination keeps the final ranking stable across scroll requests.

## Further reading

- [Shokouhi and Si, *Federated Search*](https://doi.org/10.1561/1500000010) explains result merging across independent sources.
- [Elasticsearch Async Search](https://www.elastic.co/docs/api/elasticsearch/v8/operation/operation-async-search-submit) shows how to expose provisional results during a distributed search.
- [Elasticsearch point-in-time pagination](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/paginate-search-results) describes a related approach to stable pagination.
