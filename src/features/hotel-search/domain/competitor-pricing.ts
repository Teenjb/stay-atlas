import type { SupplierHotelRecord } from "./hotel";

export interface CompetitorPrice {
  readonly internalProductId: string;
  readonly ourNightlyPrice: number;
  readonly competitorNightlyPrice: number;
  readonly currency: string;
}

export function matchCompetitorPrice(
  product: SupplierHotelRecord,
  quote: CompetitorPrice | undefined,
): SupplierHotelRecord {
  if (!quote || quote.internalProductId !== product.internalProductId ||
      quote.currency !== product.currency) return product;

  const price = quote.competitorNightlyPrice;
  if (!Number.isFinite(price) || price <= 0 || !(price < product.nightlyPrice)) return product;

  return { ...product, nightlyPrice: price };
}
