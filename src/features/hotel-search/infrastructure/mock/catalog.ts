import type { ProviderName } from "../../domain/value-objects";
import type { SupplierHotelRecord } from "../../domain/hotel";

export const PROVIDER_CONFIG: Record<
  ProviderName,
  {
    label: string;
    catalogSize: number;
    maxProductsPerCall: number;
    latencyMs: number;
    maxRequestsPerSecond: number;
    internalPrefix: string;
  }
> = {
  "service-a": {
    label: "Supplier A",
    catalogSize: 5_000,
    maxProductsPerCall: 500,
    latencyMs: 5_000,
    maxRequestsPerSecond: 500,
    internalPrefix: "a-hotel",
  },
  "service-b": {
    label: "Supplier B",
    catalogSize: 3_500,
    maxProductsPerCall: 200,
    latencyMs: 5_000,
    maxRequestsPerSecond: 200,
    internalPrefix: "b-hotel",
  },
};

const CITIES = [
  "Kyoto",
  "Osaka",
  "Tokyo",
  "Sapporo",
  "Fukuoka",
  "Nara",
  "Yokohama",
  "Kanazawa",
  "Nagoya",
  "Kobe",
  "Hakone",
  "Hiroshima",
  "Sendai",
  "Nikko",
  "Okinawa",
  "Takayama",
  "Kamakura",
  "Nagasaki",
  "Beppu",
  "Matsue",
  "Karuizawa",
  "Kagoshima",
  "Aomori",
  "Miyazaki",
];

const NAME_PARTS = [
  "Alder",
  "Amber",
  "Bluebird",
  "Cedar",
  "Clover",
  "Dawn",
  "Fern",
  "Foxglove",
  "Ginkgo",
  "Harbor",
  "Hearth",
  "Juniper",
  "Lantern",
  "Maple",
  "Moonrise",
  "Northstar",
  "Olive",
  "Paper",
  "Pearl",
  "Riverstone",
  "Saffron",
  "Silverleaf",
  "Stillwater",
  "Willow",
];

const PROPERTY_TYPES = [
  "House",
  "Lodge",
  "Hotel",
  "Inn",
  "Garden Stay",
  "Residence",
  "Retreat",
  "Court",
  "Terrace",
  "Suites",
  "Ryokan",
  "House",
];

const AMENITIES = [
  ["Free Wi-Fi", "Breakfast"],
  ["Free Wi-Fi", "Onsen"],
  ["Breakfast", "Airport transfer"],
  ["Free Wi-Fi", "Family rooms"],
  ["Onsen", "Garden"],
  ["Free Wi-Fi", "Restaurant"],
  ["Breakfast", "Late check-out"],
];

let catalogs: Record<ProviderName, SupplierHotelRecord[]> | undefined;

function getProperty(propertyIndex: number) {
  const namePairIndex = Math.floor(propertyIndex / PROPERTY_TYPES.length);
  const first = NAME_PARTS[Math.floor(namePairIndex / NAME_PARTS.length) % NAME_PARTS.length];
  const second = NAME_PARTS[namePairIndex % NAME_PARTS.length];
  const propertyType = PROPERTY_TYPES[propertyIndex % PROPERTY_TYPES.length];
  const cycle = Math.floor(propertyIndex / (NAME_PARTS.length * NAME_PARTS.length * PROPERTY_TYPES.length));
  const name = `${first} ${second} ${propertyType}${cycle > 0 ? ` ${cycle + 1}` : ""}`;
  const city = CITIES[propertyIndex % CITIES.length];
  const nightlyPrice = 9_000 + ((propertyIndex * 7_919 + 21_000) % 39_000);
  const rating = 3.6 + ((propertyIndex * 7) % 15) / 10;

  return {
    name,
    city,
    country: "Japan",
    nightlyPrice,
    rating,
    reviewCount: 24 + ((propertyIndex * 47) % 2_100),
    maxGuests: 2 + (propertyIndex % 7),
    amenities: AMENITIES[propertyIndex % AMENITIES.length],
  };
}

function createProduct(
  provider: ProviderName,
  productIndex: number,
  propertyIndex: number,
): SupplierHotelRecord {
  const config = PROVIDER_CONFIG[provider];
  const property = getProperty(propertyIndex);
  const priceOffset = provider === "service-a" ? 0 : 1_300 + ((propertyIndex * 97) % 4_700);

  return {
    provider,
    providerProductId: `${provider}-product-${String(productIndex + 1).padStart(5, "0")}`,
    internalProductId: `${config.internalPrefix}-${String(productIndex + 1).padStart(5, "0")}`,
    name: property.name,
    city: property.city,
    country: property.country,
    rating: property.rating,
    reviewCount: property.reviewCount,
    maxGuests: property.maxGuests,
    nightlyPrice: property.nightlyPrice + priceOffset,
    currency: "JPY",
    amenities: [...property.amenities],
  };
}

function buildCatalogs(): Record<ProviderName, SupplierHotelRecord[]> {
  const serviceA = Array.from({ length: PROVIDER_CONFIG["service-a"].catalogSize }, (_, index) =>
    createProduct("service-a", index, index),
  );
  const serviceB = Array.from({ length: PROVIDER_CONFIG["service-b"].catalogSize }, (_, index) => {
    const propertyIndex = index < 1_000 ? index : 5_000 + index - 1_000;
    return createProduct("service-b", index, propertyIndex);
  });

  return { "service-a": serviceA, "service-b": serviceB };
}

export function getMockCatalog(provider: ProviderName): readonly SupplierHotelRecord[] {
  catalogs ??= buildCatalogs();
  return catalogs[provider];
}

export function getMockCatalogSizes() {
  return {
    "service-a": PROVIDER_CONFIG["service-a"].catalogSize,
    "service-b": PROVIDER_CONFIG["service-b"].catalogSize,
  };
}
