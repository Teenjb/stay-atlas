import { describe, expect, it } from "vitest";
import { getMockCatalog, PROVIDER_CONFIG } from "./catalog";

describe("mock hotel catalogs", () => {
  it("contains the configured number of stable provider products", () => {
    const serviceA = getMockCatalog("service-a");
    const serviceB = getMockCatalog("service-b");

    expect(serviceA).toHaveLength(5_000);
    expect(serviceB).toHaveLength(3_500);
    expect(serviceA[0].internalProductId).toBe("a-hotel-00001");
    expect(serviceB[0].internalProductId).toBe("b-hotel-00001");
    expect(getMockCatalog("service-a")[0].internalProductId).toBe(
      serviceA[0].internalProductId,
    );
  });

  it("includes exact hotel overlaps while preserving distinct provider IDs", () => {
    const serviceA = getMockCatalog("service-a");
    const serviceB = getMockCatalog("service-b");

    expect(serviceA[0].name).toBe(serviceB[0].name);
    expect(serviceA[0].city).toBe(serviceB[0].city);
    expect(serviceA[0].internalProductId).not.toBe(
      serviceB[0].internalProductId,
    );

    const serviceAIdentities = new Set(
      serviceA.map((product) => `${product.name}\u0000${product.city}`),
    );
    const overlapCount = serviceB.filter((product) =>
      serviceAIdentities.has(`${product.name}\u0000${product.city}`),
    ).length;
    expect(overlapCount).toBe(1_000);
  });

  it("supports every guest-count option offered by the search form", () => {
    const products = [...getMockCatalog("service-a"), ...getMockCatalog("service-b")];

    expect(Math.max(...products.map((product) => product.maxGuests))).toBe(8);
  });

  it("advertises the provider latency and request capacities", () => {
    expect(PROVIDER_CONFIG["service-a"]).toMatchObject({
      catalogSize: 5_000,
      latencyMs: 5_000,
      maxRequestsPerSecond: 500,
    });
    expect(PROVIDER_CONFIG["service-b"]).toMatchObject({
      catalogSize: 3_500,
      latencyMs: 5_000,
      maxRequestsPerSecond: 200,
    });
  });
});
