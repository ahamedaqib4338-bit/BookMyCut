import type { Booking, BookingStatus, Customer, Database, Enquiry } from "@/lib/types";
import { getSlots, staffForService } from "@/lib/availability";
import { addDays, nowMinutes, PLATFORM_FEE, todayKey, toMinutes } from "@/lib/format";
import { SALONS } from "./salons";

export const DB_VERSION = 2;
export const DEMO_CUSTOMER_ID = "c1";
export const DEMO_SALON_ID = "sandali";
export const ADMIN_EMAIL = "admin@salonconnect.demo";

const customer = (id: string, name: string, phone: string, city: string, joinedOn: string): Customer => ({
  id,
  name,
  phone,
  city,
  joinedOn,
  email: `${name.split(" ")[0].toLowerCase()}@salonconnect.demo`,
  status: "active",
});

const CUSTOMERS: Customer[] = [
  customer("c1", "Nethmi Perera", "077 555 0101", "Colombo", "2026-03-14"),
  customer("c2", "Tharushi Amarasinghe", "071 555 0102", "Colombo", "2026-03-20"),
  customer("c3", "Dinesh Kumar", "076 555 0103", "Colombo", "2026-04-05"),
  customer("c4", "Hiruni Alwis", "070 555 0104", "Kandy", "2026-04-19"),
  customer("c5", "Fathima Rizna", "077 555 0105", "Kandy", "2026-05-02"),
  customer("c6", "Roshan Fernando", "072 555 0106", "Negombo", "2026-05-27"),
  customer("c7", "Kavindi Samarakoon", "078 555 0107", "Kandy", "2026-06-11"),
  customer("c8", "Melanie De Silva", "075 555 0108", "Negombo", "2026-07-08"),
  customer("c9", "Imran Saleem", "077 555 0109", "Colombo", "2026-08-15"),
  customer("c10", "Senuri Kodikara", "071 555 0110", "Galle", "2026-09-03"),
];

const ENQUIRIES: Enquiry[] = [
  {
    id: "e1",
    salonName: "Mahaweli Men's Lounge",
    contactName: "Janith Karunaratne",
    phone: "081 555 0154",
    email: "janith@salonconnect.demo",
    city: "Kandy",
    message: "Two-chair barbershop in Katugastota. We take bookings by phone now and lose a lot of calls on weekends.",
    createdOn: "2026-12-28",
    status: "new",
  },
  {
    id: "e2",
    salonName: "Ocean Glow Beauty",
    contactName: "Piumi Liyanage",
    phone: "091 555 0162",
    email: "piumi@salonconnect.demo",
    city: "Galle",
    message: "Facials, waxing and bridal makeup near Unawatuna. Many of our customers are tourists.",
    createdOn: "2026-12-27",
    status: "new",
  },
];

/** Date-free data, safe to render on the server. */
export const STATIC_DB: Database = {
  version: DB_VERSION,
  salons: SALONS,
  customers: CUSTOMERS,
  bookings: [],
  enquiries: ENQUIRIES,
  session: null,
};

/** Small seeded generator, so every reset gives the same demo. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Builds appointments relative to today, using the real slot rules so none overlap. */
export function createSeed(): Database {
  const today = todayKey();
  const rand = random(94);
  const pick = <T,>(items: T[]) => items[Math.floor(rand() * items.length)];
  const bookings: Booking[] = [];

  const place = (
    customerId: string,
    salonId: string,
    serviceIndex: number,
    offset: number,
    status: (date: string, time: string) => BookingStatus,
  ): boolean => {
    const salon = SALONS.find((s) => s.id === salonId)!;
    const service = salon.services[serviceIndex];
    const date = addDays(today, offset);
    const slots = getSlots({
      salon,
      staffIds: staffForService(salon, service.id).map((s) => s.id),
      duration: service.duration,
      date,
      bookings,
      includePast: true,
    });
    if (!slots.length) return false;
    const slot = pick(slots);
    const staffId = pick(slot.staffIds);
    const staff = salon.staff.find((s) => s.id === staffId)!;
    const finalStatus = status(date, slot.time);
    bookings.push({
      id: `SC-${10240 + bookings.length}`,
      salonId,
      customerId,
      serviceId: service.id,
      staffId: staff.id,
      salonName: salon.name,
      customerName: CUSTOMERS.find((c) => c.id === customerId)!.name,
      serviceName: service.name,
      staffName: staff.name,
      duration: service.duration,
      price: service.price,
      fee: PLATFORM_FEE,
      date,
      time: slot.time,
      status: finalStatus,
      type: finalStatus === "pending" || salon.bookingMode === "manual" ? "request" : "instant",
      createdAt: `${addDays(date < today ? date : today, -1 - Math.floor(rand() * 4))}T${slot.time}:00`,
    });
    return true;
  };

  /** Tries following days until the salon is open. */
  const placeNear = (c: string, s: string, i: number, offset: number, status: BookingStatus) => {
    for (let n = 0; n < 5; n++) if (place(c, s, i, offset + (offset < 0 ? -n : n), () => status)) return;
  };

  // The demo customer's story
  placeNear("c1", "sandali", 0, 3, "confirmed");
  placeNear("c1", "araliya", 3, 6, "pending");
  placeNear("c1", "lagoon-nails", 1, -9, "completed");
  placeNear("c1", "sandali", 3, -24, "completed");
  placeNear("c1", "seabreeze", 2, -31, "cancelled");
  // Requests waiting for the demo salon
  placeNear("c2", "sandali", 2, 1, "pending");
  placeNear("c8", "sandali", 6, 2, "pending");
  placeNear("c9", "sandali", 1, 4, "pending");

  const others = CUSTOMERS.slice(1).map((c) => c.id);
  for (const salon of SALONS.filter((s) => s.status === "approved")) {
    for (let offset = -14; offset <= 10; offset++) {
      const count = offset === 0 ? 4 : 1 + Math.floor(rand() * 3);
      for (let n = 0; n < count; n++) {
        const roll = rand();
        place(pick(others), salon.id, Math.floor(rand() * salon.services.length), offset, (date, time) => {
          const past = date < today || (date === today && toMinutes(time) < nowMinutes());
          if (past) return roll < 0.1 ? "cancelled" : "completed";
          if (offset > 0 && roll < (salon.bookingMode === "manual" ? 0.3 : 0.06)) return "pending";
          return roll > 0.95 ? "cancelled" : "confirmed";
        });
      }
    }
  }

  return { ...STATIC_DB, bookings };
}
