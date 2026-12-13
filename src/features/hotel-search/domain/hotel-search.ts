import { Hotel } from "./hotel";
import type { SupplierHotelRecord } from "./hotel";
import type { StayPeriod } from "./value-objects";

export type HotelSearchSort = "price" | "rating";

export class HotelSearch {
  static aggregate(
    supplierRecords: readonly SupplierHotelRecord[],
    stayPeriod: StayPeriod,
  ): Hotel[] {
    const hotelsByIdentity = new Map<string, Hotel>();

    for (const record of supplierRecords) {
      const identity = JSON.stringify([record.name, record.city]);
      const hotel = hotelsByIdentity.get(identity);
      if (hotel) hotel.addSupplierRecord(record, stayPeriod);
      else hotelsByIdentity.set(identity, Hotel.fromSupplierRecord(record, stayPeriod));
    }

    return [...hotelsByIdentity.values()];
  }

  static sort(hotels: readonly Hotel[], sort: HotelSearchSort): Hotel[] {
    return [...hotels].sort((left, right) => {
      const leftView = left.toSnapshot();
      const rightView = right.toSnapshot();
      const leftPrice = Math.min(...leftView.offers.map((offer) => offer.totalStayPrice.amount));
      const rightPrice = Math.min(...rightView.offers.map((offer) => offer.totalStayPrice.amount));
      const comparison = sort === "price"
        ? leftPrice - rightPrice
        : right.rating - left.rating || leftPrice - rightPrice;
      return comparison || left.hotelId.value.localeCompare(right.hotelId.value);
    });
  }
}
