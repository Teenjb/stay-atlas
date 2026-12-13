import { HotelSearchCriteria } from "../domain/value-objects";
import type { HotelSearchPageRequest } from "./search-contracts";

export class InvalidHotelSearchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidHotelSearchError";
  }
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function parseHotelSearchParams(
  input: Record<string, string | null | undefined>,
): HotelSearchCriteria {
  const destination = input.destination?.trim() ?? "";
  const checkIn = input.checkIn ?? "";
  const checkOut = input.checkOut ?? "";
  const guests = Number(input.guests);

  if (!destination) throw new InvalidHotelSearchError("Enter a destination.");
  if (destination.length > 80) {
    throw new InvalidHotelSearchError("Destination must be 80 characters or fewer.");
  }
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut)) {
    throw new InvalidHotelSearchError("Enter valid check-in and check-out dates.");
  }
  if (checkOut <= checkIn) {
    throw new InvalidHotelSearchError("Check-out must be after check-in.");
  }
  if (!Number.isInteger(guests) || guests < 1 || guests > 8) {
    throw new InvalidHotelSearchError("Guests must be between 1 and 8.");
  }

  return HotelSearchCriteria.create({ destination, checkIn, checkOut, guests });
}

function parseInteger(
  value: string | null | undefined,
  defaultValue: number,
  field: string,
  invalidMessage = `${field} must be a nonnegative integer.`,
): number {
  if (value === null || value === undefined) return defaultValue;
  if (!/^(0|[1-9]\d*)$/.test(value)) {
    throw new InvalidHotelSearchError(invalidMessage);
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new InvalidHotelSearchError(invalidMessage);
  return parsed;
}

export function parseHotelSearchPageRequest(
  input: Record<string, string | null | undefined>,
): HotelSearchPageRequest {
  const offset = parseInteger(input.offset, 0, "Offset");
  const limit = parseInteger(
    input.limit,
    8,
    "Limit",
    "Limit must be between 1 and 50.",
  );
  if (limit < 1 || limit > 50) {
    throw new InvalidHotelSearchError("Limit must be between 1 and 50.");
  }

  const sort = input.sort ?? "price";
  if (sort !== "price" && sort !== "rating") {
    throw new InvalidHotelSearchError("Sort must be price or rating.");
  }
  return { offset, limit, sort };
}

