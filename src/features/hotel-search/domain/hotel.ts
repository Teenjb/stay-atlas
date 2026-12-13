import {
  DomainValidationError,
  HotelId,
  Money,
  ProviderProductId,
  type ProviderName,
  StayPeriod,
} from "./value-objects";

export interface SupplierHotelRecord {
  provider: ProviderName;
  providerProductId: string;
  internalProductId: string;
  name: string;
  city: string;
  country: string;
  rating: number;
  reviewCount: number;
  maxGuests: number;
  nightlyPrice: number;
  currency: string;
  amenities: string[];
}

export interface HotelOfferSnapshot {
  readonly provider: ProviderName;
  readonly providerProductId: string;
  readonly internalProductId: string;
  readonly nightlyPrice: Money;
  readonly totalStayPrice: Money;
}

export interface HotelSnapshot {
  hotelId: string;
  name: string;
  city: string;
  country: string;
  rating: number;
  reviewCount: number;
  maxGuests: number;
  amenities: string[];
  offers: HotelOfferSnapshot[];
}

export class Hotel {
  readonly hotelId: HotelId;
  readonly name: string;
  readonly city: string;
  private countryValue: string;
  private ratingWeightedTotal: number;
  private ratingReviewWeight: number;
  private ratingUnweightedTotal: number;
  private ratingRecordCount: number;
  private reviewCountValue: number;
  private maxGuestsValue: number;
  private readonly amenitiesValue: Set<string>;
  private readonly offersValue: HotelOfferSnapshot[] = [];
  private readonly offerIds = new Set<string>();

  private constructor(record: SupplierHotelRecord, stayPeriod: StayPeriod) {
    this.validateRecord(record);
    this.hotelId = HotelId.from(record.name, record.city);
    this.name = record.name;
    this.city = record.city;
    this.countryValue = record.country;
    this.ratingWeightedTotal = record.rating * record.reviewCount;
    this.ratingReviewWeight = record.reviewCount;
    this.ratingUnweightedTotal = record.rating;
    this.ratingRecordCount = 1;
    this.reviewCountValue = record.reviewCount;
    this.maxGuestsValue = record.maxGuests;
    this.amenitiesValue = new Set(record.amenities);
    this.addOffer(record, stayPeriod);
  }

  static fromSupplierRecord(record: SupplierHotelRecord, stayPeriod: StayPeriod): Hotel {
    return new Hotel(record, stayPeriod);
  }

  get rating(): number {
    return this.ratingReviewWeight > 0
      ? this.ratingWeightedTotal / this.ratingReviewWeight
      : this.ratingUnweightedTotal / this.ratingRecordCount;
  }

  get reviewCount(): number {
    return this.reviewCountValue;
  }

  get maxGuests(): number {
    return this.maxGuestsValue;
  }

  addSupplierRecord(record: SupplierHotelRecord, stayPeriod: StayPeriod): void {
    this.validateRecord(record);
    if (record.name !== this.name || record.city !== this.city) {
      throw new DomainValidationError("A hotel can only contain offers with the same exact name and city.");
    }

    const newOffer = this.createOffer(record, stayPeriod);
    this.ratingWeightedTotal += record.rating * record.reviewCount;
    this.ratingReviewWeight += record.reviewCount;
    this.ratingUnweightedTotal += record.rating;
    this.ratingRecordCount += 1;
    this.reviewCountValue += record.reviewCount;
    this.maxGuestsValue = Math.max(this.maxGuestsValue, record.maxGuests);
    for (const amenity of record.amenities) this.amenitiesValue.add(amenity);
    if (record.provider === "service-a") this.countryValue = record.country;
    this.offerIds.add(newOffer.key);
    this.offersValue.push(newOffer.offer);
  }

  toSnapshot(): HotelSnapshot {
    return {
      hotelId: this.hotelId.value,
      name: this.name,
      city: this.city,
      country: this.countryValue,
      rating: this.rating,
      reviewCount: this.reviewCountValue,
      maxGuests: this.maxGuestsValue,
      amenities: [...this.amenitiesValue],
      offers: this.offersValue.map((offer) => ({ ...offer })).sort((left, right) =>
        left.totalStayPrice.amount - right.totalStayPrice.amount ||
        left.provider.localeCompare(right.provider) ||
        left.providerProductId.localeCompare(right.providerProductId),
      ),
    };
  }

  private addOffer(record: SupplierHotelRecord, stayPeriod: StayPeriod): void {
    const { key, offer } = this.createOffer(record, stayPeriod);
    this.offerIds.add(key);
    this.offersValue.push(offer);
  }

  private createOffer(record: SupplierHotelRecord, stayPeriod: StayPeriod): {
    key: string;
    offer: HotelOfferSnapshot;
  } {
    const id = ProviderProductId.create(
      record.provider,
      record.providerProductId,
      record.internalProductId,
    );
    const offerKey = `${id.provider}:${id.providerProductId}`;
    if (this.offerIds.has(offerKey)) {
      throw new DomainValidationError("A provider product can only be added once to a hotel.");
    }
    const nightlyPrice = Money.create(record.nightlyPrice, record.currency);
    return {
      key: offerKey,
      offer: {
        provider: id.provider,
        providerProductId: id.providerProductId,
        internalProductId: id.internalProductId,
        nightlyPrice,
        totalStayPrice: nightlyPrice.multiply(stayPeriod.nights),
      },
    };
  }

  private validateRecord(record: SupplierHotelRecord): void {
    if (!record.name.trim() || !record.city.trim() || !record.country.trim()) {
      throw new DomainValidationError("Supplier hotel name, city, and country are required.");
    }
    if (!Number.isFinite(record.rating) || record.rating < 0 || record.rating > 5) {
      throw new DomainValidationError("Hotel rating must be between 0 and 5.");
    }
    if (!Number.isInteger(record.reviewCount) || record.reviewCount < 0) {
      throw new DomainValidationError("Review count must be a nonnegative integer.");
    }
    if (!Number.isInteger(record.maxGuests) || record.maxGuests < 1) {
      throw new DomainValidationError("Maximum guest capacity must be a positive integer.");
    }
  }
}
