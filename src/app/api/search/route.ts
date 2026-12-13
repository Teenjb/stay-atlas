import { AllProvidersUnavailableError, SearchSnapshotExpiredError } from "@/features/hotel-search/application/search-hotels";
import {
  InvalidHotelSearchError,
  parseHotelSearchPageRequest,
  parseHotelSearchParams,
} from "@/features/hotel-search/contracts/search-validation";
import { toSearchPageResponse } from "@/features/hotel-search/contracts/search-mappers";
import { hotelSearch } from "@/features/hotel-search/infrastructure/configure-search";

export async function GET(request: Request): Promise<Response> {
  const searchParams = new URL(request.url).searchParams;
  const input = {
    destination: searchParams.get("destination"),
    checkIn: searchParams.get("checkIn"),
    checkOut: searchParams.get("checkOut"),
    guests: searchParams.get("guests"),
  };

  let params;
  let page;
  try {
    params = parseHotelSearchParams(input);
    page = parseHotelSearchPageRequest({
      offset: searchParams.get("offset"),
      limit: searchParams.get("limit"),
      sort: searchParams.get("sort"),
    });
  } catch (error) {
    if (error instanceof InvalidHotelSearchError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json({ error: "The search request is invalid." }, { status: 400 });
  }

  try {
    const snapshotId = searchParams.get("snapshotId");
    const result = await hotelSearch.execute(params, snapshotId ? { ...page, snapshotId } : page);
    return Response.json(toSearchPageResponse(result), {
      headers: { "x-cache": result.cacheHit ? "HIT" : "MISS" },
    });
  } catch (error) {
    if (error instanceof SearchSnapshotExpiredError) {
      return Response.json({ error: error.message }, { status: 410 });
    }
    if (error instanceof AllProvidersUnavailableError) {
      return Response.json(
        { error: error.message, sources: error.sources },
        { status: 502 },
      );
    }
    return Response.json(
      { error: "Hotel search is temporarily unavailable. Please try again." },
      { status: 500 },
    );
  }
}
