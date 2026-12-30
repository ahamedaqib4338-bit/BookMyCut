import type { Block, Booking, BookingStatus, Customer, Database, Enquiry, Inquiry, Message } from "@/lib/types";
import { getSlots, isInstant, staffForService } from "@/lib/availability";
import { addDays, formatDate, formatTime, lkr, nowMinutes, PLATFORM_FEE, todayKey, toMinutes } from "@/lib/format";
import { SALONS } from "./salons";

export const DB_VERSION = 3;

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
  blocks: [],
  inquiries: [],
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
  const blocks: Block[] = [];
  const inquiries: Inquiry[] = [];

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
      diary: { bookings, blocks },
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
      type: isInstant(service) ? "instant" : "request",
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
  placeNear("c1", "araliya", 3, 6, "confirmed");
  placeNear("c1", "lagoon-nails", 1, -9, "completed");
  placeNear("c1", "sandali", 3, -24, "completed");
  placeNear("c1", "seabreeze", 2, -31, "cancelled");
  // Phone bookings the demo salon has already filled in for today
  const demo = SALONS.find((s) => s.id === "sandali")!;
  for (const [staffIndex, time, name] of [
    [0, "11:00", "Mrs Silva"],
    [0, "15:00", ""],
    [1, "13:30", "Ruwan"],
  ] as const) {
    const staffId = demo.staff[staffIndex].id;
    blocks.push({
      ...{ id: `b${blocks.length + 1}`, salonId: demo.id, staffId, date: today, time, duration: 30, name },
      kind: "phone",
    });
  }

  // Inquiries waiting for the demo salon
  const ask = (
    customerId: string,
    serviceIndex: number,
    staffIndex: number,
    offset: number,
    gender: Inquiry["gender"],
    talk: [from: "customer" | "salon", text: string][],
    offerPrice?: number,
  ) => {
    const who = CUSTOMERS.find((c) => c.id === customerId)!;
    const service = demo.services[serviceIndex];
    const staff = demo.staff[staffIndex];
    for (let n = 0; n < 5; n++) {
      const date = addDays(today, offset + n);
      const query = { salon: demo, staffIds: [staff.id], duration: service.duration, date };
      const slots = getSlots({ ...query, diary: { bookings, blocks } });
      if (!slots.length) continue;
      const { time } = pick(slots);
      const createdAt = new Date().toISOString();
      const messages: Message[] = talk.map(([from, text]) => ({ from, text, at: createdAt }));
      const shared = {
        ...{ salonId: demo.id, customerId, serviceId: service.id, staffId: staff.id, salonName: demo.name },
        ...{ customerName: who.name, serviceName: service.name, staffName: staff.name, duration: service.duration },
        ...{ date, time, createdAt },
      };
      let bookingId: string | undefined;
      if (offerPrice) {
        bookingId = `SC-${10240 + bookings.length}`;
        bookings.push({ ...shared, id: bookingId, price: offerPrice, fee: PLATFORM_FEE, status: "pending", type: "request" });
        const text = `${staff.name} said yes: ${formatDate(date)}, ${formatTime(time)}, ${lkr(offerPrice)}`;
        messages.push({ from: "note", text, at: createdAt });
      }
      inquiries.push({
        ...shared,
        ...{ id: `q${inquiries.length + 1}`, gender, phone: who.phone, price: service.price, messages, bookingId },
        ...{ declined: false, unreadBySalon: !offerPrice, unreadByCustomer: false },
      });
      return;
    }
  };
  ask("c2", 2, 1, 1, "female", [["customer", "Hi, I want light brown balayage. My hair is long and I coloured it black last year. Is that OK?"]]);
  ask("c8", 6, 2, 2, "female", [["customer", "I need makeup for my friend's wedding. I must leave the salon by 4 PM."]], 9500);
  ask("c9", 4, 0, 4, "male", [
    ["customer", "How long does keratin take for short hair?"],
    ["salon", "About 2 hours for short hair."],
    ["customer", "Good. Can I come at this time?"],
  ]);

  const others = CUSTOMERS.slice(1).map((c) => c.id);
  for (const salon of SALONS.filter((s) => s.status === "approved")) {
    for (let offset = -14; offset <= 10; offset++) {
      const count = offset === 0 ? 4 : 1 + Math.floor(rand() * 3);
      for (let n = 0; n < count; n++) {
        const roll = rand();
        place(pick(others), salon.id, Math.floor(rand() * salon.services.length), offset, (date, time) => {
          const past = date < today || (date === today && toMinutes(time) < nowMinutes());
          if (past) return roll < 0.1 ? "cancelled" : "completed";
          return roll > 0.95 ? "cancelled" : "confirmed";
        });
      }
    }
  }

  return { ...STATIC_DB, bookings, blocks, inquiries };
}
