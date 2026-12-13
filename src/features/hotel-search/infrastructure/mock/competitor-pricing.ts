import type { CompetitorPricing } from "../../application/ports";
import type { CompetitorPrice } from "../../domain/competitor-pricing";
import { getMockCatalog } from "./catalog";

export function createMockCompetitorPricing(): CompetitorPricing {
  let table: Map<string, CompetitorPrice> | undefined;

  return {
    async findPrices(internalProductIds) {
      if (!table) {
        table = new Map();
        for (const [index, product] of getMockCatalog("service-b").entries()) {
          if (index % 3 !== 0) continue;
          table.set(product.internalProductId, {
            internalProductId: product.internalProductId,
            ourNightlyPrice: product.nightlyPrice,
            competitorNightlyPrice: Math.round(product.nightlyPrice * (index % 2 === 0 ? 0.6 : 1.1)),
            currency: product.currency,
          });
        }
      }

      return internalProductIds.flatMap((id) => {
        const quote = table?.get(id);
        return quote ? [quote] : [];
      });
    },
  };
}
