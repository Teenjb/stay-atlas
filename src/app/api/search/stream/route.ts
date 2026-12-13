import { AllProvidersUnavailableError } from "@/features/hotel-search/application/search-hotels";
import type { HotelSearchStreamEvent } from "@/features/hotel-search/contracts/search-contracts";
import { toSearchPageResponse } from "@/features/hotel-search/contracts/search-mappers";
import {
  InvalidHotelSearchError,
  parseHotelSearchPageRequest,
  parseHotelSearchParams,
} from "@/features/hotel-search/contracts/search-validation";
import { hotelSearch } from "@/features/hotel-search/infrastructure/configure-search";

export function GET(request: Request): Response {
  const query = new URL(request.url).searchParams;
  let criteria;
  let page;
  try {
    criteria = parseHotelSearchParams(Object.fromEntries(query));
    page = parseHotelSearchPageRequest({ sort: query.get("sort") });
  } catch (error) {
    const message = error instanceof InvalidHotelSearchError ? error.message : "The search request is invalid.";
    return Response.json({ error: message }, { status: 400 });
  }

  const cancellation = new AbortController();
  const signal = AbortSignal.any([request.signal, cancellation.signal]);
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: HotelSearchStreamEvent) => {
        if (!signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      try {
        const result = await hotelSearch.execute(criteria, page, {
          signal,
          preview: (preview, suppliers) => send({
            type: "preview", page: toSearchPageResponse(preview), suppliers,
          }),
        });
        send({ type: "complete", page: toSearchPageResponse(result) });
      } catch (error) {
        if (error instanceof AllProvidersUnavailableError) {
          send({ type: "error", error: error.message, sources: error.sources });
        } else {
          send({ type: "error", error: "Hotel search is temporarily unavailable. Please try again." });
        }
      } finally {
        if (!cancellation.signal.aborted) controller.close();
      }
    },
    cancel() {
      cancellation.abort();
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
