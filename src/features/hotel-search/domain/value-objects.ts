export type ProviderName = "service-a" | "service-b";

export class DomainValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainValidationError";
  }
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export class StayPeriod {
  private constructor(
    readonly checkIn: string,
    readonly checkOut: string,
    readonly nights: number,
  ) {}

  static create(checkIn: string, checkOut: string): StayPeriod {
    if (!isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn) {
      throw new DomainValidationError("A stay must have valid dates and at least one night.");
    }
    const start = Date.parse(`${checkIn}T00:00:00.000Z`);
    const end = Date.parse(`${checkOut}T00:00:00.000Z`);
    return new StayPeriod(checkIn, checkOut, (end - start) / 86_400_000);
  }
}

export class HotelSearchCriteria {
  private constructor(
    readonly destination: string,
    readonly stayPeriod: StayPeriod,
    readonly guests: number,
  ) {}

  static create(input: {
    destination: string;
    checkIn: string;
    checkOut: string;
    guests: number;
  }): HotelSearchCriteria {
    const destination = input.destination.trim();
    if (!destination || destination.length > 80) {
      throw new DomainValidationError("Destination must contain 1 to 80 characters.");
    }
    if (!Number.isInteger(input.guests) || input.guests < 1 || input.guests > 8) {
      throw new DomainValidationError("Guests must be an integer between 1 and 8.");
    }
    return new HotelSearchCriteria(
      destination,
      StayPeriod.create(input.checkIn, input.checkOut),
      input.guests,
    );
  }

  toCacheKey(): string {
    return JSON.stringify([
      this.destination.toLocaleLowerCase(),
      this.stayPeriod.checkIn,
      this.stayPeriod.checkOut,
      this.guests,
    ]);
  }
}

export class HotelId {
  private constructor(readonly value: string) {}

  static from(name: string, city: string): HotelId {
    if (!name || !city) throw new DomainValidationError("Hotel name and city are required.");
    return new HotelId(`hotel-${encodeURIComponent(city).replaceAll("-", "%2D")}-${encodeURIComponent(name).replaceAll("-", "%2D")}`);
  }
}

export class ProviderProductId {
  private constructor(
    readonly provider: ProviderName,
    readonly providerProductId: string,
    readonly internalProductId: string,
  ) {}

  static create(
    provider: ProviderName,
    providerProductId: string,
    internalProductId: string,
  ): ProviderProductId {
    if (!providerProductId.trim() || !internalProductId.trim()) {
      throw new DomainValidationError("Provider and internal product IDs are required.");
    }
    return new ProviderProductId(provider, providerProductId, internalProductId);
  }
}

export class Money {
  private constructor(readonly amount: number, readonly currency: string) {}

  static create(amount: number, currency: string): Money {
    if (!Number.isFinite(amount) || amount < 0) {
      throw new DomainValidationError("Money amount must be a nonnegative finite number.");
    }
    if (!/^[A-Z]{3}$/.test(currency)) {
      throw new DomainValidationError("Currency must be a three-letter uppercase code.");
    }
    return new Money(amount, currency);
  }

  multiply(quantity: number): Money {
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new DomainValidationError("Money quantity must be a positive integer.");
    }
    return Money.create(this.amount * quantity, this.currency);
  }
}
