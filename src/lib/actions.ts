"use client";

import type {
  Block,
  Booking,
  BookingStatus,
  Customer,
  Database,
  Enquiry,
  Gender,
  Inquiry,
  Message,
  PublicSalon,
  Salon,
  SalonStatus,
  Service,
  Session,
  Staff,
} from "./types";
import {
  busyTimes,
  getSlots,
  isInstant,
  isOfferLive,
  overlapping,
  SLOT_STEP,
  staffForService,
  startsInPast,
  type Busy,
} from "./availability";
import { addDays, formatDate, formatTime, lkr, nowMinutes, PLATFORM_FEE, todayKey, toMinutes, toTime } from "./format";
import { getDb, setDb } from "./store";
import type { Viewer } from "./viewer";

type Result<T = undefined> = { ok: true; value: T } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });

export const newId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`;

/* ---------- Session ---------- */

/** Copies the real login into the browser store. See components/session-sync.tsx. */
export function applyViewer(viewer: Viewer | null) {
  setDb((db) => {
    if (!viewer || viewer.needsCode) return db.session ? { ...db, session: null } : db;
    const { id, name, email, phone, city, joinedOn, suspended, role, salons } = viewer;
    if (role === "customer") {
      const customer: Customer = {
        ...db.customers.find((c) => c.id === id), // keeps what only the browser knows, such as gender
        ...{ id, name, email, phone, city, joinedOn, status: suspended ? "suspended" : "active" },
      };
      return { ...db, customers: upsert(db.customers, customer), session: { role, customerId: id } };
    }
    const current = db.session?.role === "owner" ? db.session.salonId : "";
    const session: Session =
      role === "admin" ? { role } : { role, salonId: salons.some((s) => s.slug === current) ? current : salons[0].slug };
    return { ...db, session };
  });
}

export const viewAsSalon = (salonId: string) => setDb((db) => ({ ...db, session: { role: "owner", salonId } }));

const emailTaken = (email: string, exceptId?: string) => {
  const e = email.trim().toLowerCase();
  const db = getDb();
  return (
    db.customers.some((c) => c.id !== exceptId && c.email.toLowerCase() === e) ||
    db.salons.some((s) => s.id !== exceptId && s.email.toLowerCase() === e)
  );
};

/* ---------- Customers ---------- */

export function updateCustomer(id: string, patch: Partial<Customer>): Result {
  if (patch.email && emailTaken(patch.email, id)) return fail("That email is already in use.");
  setDb((db) => ({ ...db, customers: db.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  return { ok: true, value: undefined };
}

/** After an account is deleted, leaves nothing about that person in this browser. */
export const forgetCustomer = (id: string) =>
  setDb((db) => ({
    ...db,
    customers: db.customers.filter((c) => c.id !== id),
    bookings: db.bookings.filter((b) => b.customerId !== id),
    inquiries: db.inquiries.filter((q) => q.customerId !== id),
  }));

/* ---------- Bookings ---------- */

export interface BookingInput {
  serviceId: string;
  /** null = any available stylist */
  staffId: string | null;
  customerId: string;
  date: string;
  time: string;
}

const freshBookingId = (db: Database) => {
  let id: string;
  do id = `SC-${20000 + Math.floor(Math.random() * 80000)}`;
  while (db.bookings.some((b) => b.id === id));
  return id;
};

/**
 * Books a haircut. Other services go through `sendInquiry`. The salon comes from the database, passed
 * through `withBrowserIds`; the booking itself is still kept in the browser.
 */
export function createBooking(salon: PublicSalon, input: BookingInput): Result<Booking> {
  const db = getDb();
  const service = salon.services.find((s) => s.id === input.serviceId);
  const customer = db.customers.find((c) => c.id === input.customerId);
  if (!service || !customer || !isInstant(service))
    return fail("This service is no longer available. Please choose another.");
  // They may have been suspended after signing in.
  if (customer.status === "suspended") return fail("This account has been suspended. Please contact support.");

  // Check again at the last moment: the slot may have gone in another tab.
  const staffIds = input.staffId ? [input.staffId] : staffForService(salon, service.id).map((s) => s.id);
  const slot = getSlots({
    salon,
    staffIds,
    duration: service.duration,
    date: input.date,
    diary: db,
  }).find((s) => s.time === input.time);
  if (!slot) return fail("That time has just been taken. Please pick another slot.");
  const staff = salon.staff.find((s) => s.id === slot.staffIds[0])!;

  const booking: Booking = {
    id: freshBookingId(db),
    salonId: salon.id,
    customerId: customer.id,
    serviceId: service.id,
    staffId: staff.id,
    salonName: salon.name,
    customerName: customer.name,
    serviceName: service.name,
    staffName: staff.name,
    duration: service.duration,
    price: service.price,
    fee: PLATFORM_FEE,
    date: input.date,
    time: input.time,
    status: "confirmed",
    type: "instant",
    createdAt: new Date().toISOString(),
  };
  setDb((d) => ({ ...d, bookings: [...d.bookings, booking] }));
  return { ok: true, value: booking };
}

export const setBookingStatus = (id: string, status: BookingStatus) =>
  setDb((db) => ({ ...db, bookings: db.bookings.map((b) => (b.id === id ? { ...b, status } : b)) }));

/** For haircuts. A visit agreed by inquiry is changed by asking the salon. */
export function rescheduleBooking(salon: PublicSalon, id: string, date: string, time: string): Result {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === id);
  if (!booking || booking.type !== "instant" || !isUpcoming(booking)) return fail("This booking can no longer be changed.");
  const free = getSlots({
    salon,
    staffIds: [booking.staffId],
    duration: booking.duration,
    date,
    diary: db,
    ignoreId: id,
  }).some((s) => s.time === time);
  if (!free) return fail("That time has just been taken. Please pick another slot.");
  setDb((d) => ({ ...d, bookings: d.bookings.map((b) => (b.id === id ? { ...b, date, time } : b)) }));
  return { ok: true, value: undefined };
}

/* ---------- Inquiries: ask, agree, pay ---------- */

export interface InquiryInput {
  serviceId: string;
  staffId: string;
  customerId: string;
  date: string;
  time: string;
  gender: Gender;
  text: string;
}

const message = (from: Message["from"], text: string): Message => ({ from, text, at: new Date().toISOString() });

const editInquiry = (db: Database, id: string, fn: (q: Inquiry) => Inquiry): Database => ({
  ...db,
  inquiries: db.inquiries.map((q) => (q.id === id ? fn(q) : q)),
});

/** Asks a named person about a service. Nothing is held until they accept. */
export function sendInquiry(salon: PublicSalon, input: InquiryInput): Result<Inquiry> {
  const db = getDb();
  const service = salon.services.find((s) => s.id === input.serviceId);
  const staff = service && staffForService(salon, service.id).find((s) => s.id === input.staffId);
  const customer = db.customers.find((c) => c.id === input.customerId);
  if (!service || !staff || !customer) return fail("This service is no longer available. Please choose another.");
  if (customer.status === "suspended") return fail("This account has been suspended. Please contact support.");
  const free = getSlots({ salon, staffIds: [staff.id], duration: service.duration, date: input.date, diary: db });
  if (!free.some((s) => s.time === input.time)) return fail("That time has just been taken. Please pick another time.");

  const inquiry: Inquiry = {
    id: newId("q"),
    salonId: salon.id,
    customerId: customer.id,
    serviceId: service.id,
    staffId: staff.id,
    salonName: salon.name,
    customerName: customer.name,
    gender: input.gender,
    phone: customer.phone,
    serviceName: service.name,
    staffName: staff.name,
    price: service.price,
    duration: service.duration,
    date: input.date,
    time: input.time,
    messages: [message("customer", input.text.trim())],
    declined: false,
    unreadBySalon: true,
    unreadByCustomer: false,
    createdAt: new Date().toISOString(),
  };
  setDb((d) => ({
    ...d,
    inquiries: [inquiry, ...d.inquiries],
    customers: d.customers.map((c) => (c.id === customer.id ? { ...c, gender: input.gender } : c)),
  }));
  return { ok: true, value: inquiry };
}

export type Side = "customer" | "salon";

export const sendMessage = (id: string, from: Side, text: string) =>
  setDb((db) =>
    editInquiry(db, id, (q) => ({
      ...q,
      messages: [...q.messages, message(from, text.trim())],
      unreadBySalon: from === "customer" ? true : q.unreadBySalon,
      unreadByCustomer: from === "salon" ? true : q.unreadByCustomer,
    })),
  );

export const markRead = (id: string, side: Side) =>
  setDb((db) =>
    editInquiry(db, id, (q) => ({ ...q, [side === "salon" ? "unreadBySalon" : "unreadByCustomer"]: false })),
  );

export type InquiryState = "asked" | "offered" | "expired" | "booked" | "cancelled" | "declined";

export function inquiryState(q: Inquiry, bookings: Booking[]): { state: InquiryState; booking?: Booking } {
  const booking = bookings.find((b) => b.id === q.bookingId);
  if (booking) {
    if (booking.status === "confirmed" || booking.status === "completed") return { state: "booked", booking };
    if (booking.status === "pending") return { state: isOfferLive(booking) ? "offered" : "expired", booking };
    return { state: "cancelled", booking };
  }
  return { state: q.declined ? "declined" : "asked" };
}

export interface Offer {
  date: string;
  time: string;
  duration: number;
  price: number;
}

/** The salon says yes. The time is held in the calendar until the customer pays. */
export function acceptInquiry(id: string, { date, time, duration, price }: Offer): Result {
  const db = getDb();
  const q = db.inquiries.find((x) => x.id === id);
  const salon = db.salons.find((s) => s.id === q?.salonId);
  if (!q || !salon) return fail("This inquiry is no longer here.");
  const { state } = inquiryState(q, db.bookings);
  if (state === "offered" || state === "booked") return fail("You already accepted this.");
  if (!Number.isInteger(price) || price < 100 || price > 1000000) return fail("Enter a price of LKR 100 or more.");
  const free = getSlots({ salon, staffIds: [q.staffId], duration, date, diary: db, bySalon: true });
  if (!free.some((s) => s.time === time)) return fail("This time is not free. Please pick another time.");

  const booking: Booking = {
    id: freshBookingId(db),
    salonId: q.salonId,
    customerId: q.customerId,
    serviceId: q.serviceId,
    staffId: q.staffId,
    salonName: q.salonName,
    customerName: q.customerName,
    serviceName: q.serviceName,
    staffName: q.staffName,
    duration,
    price,
    fee: PLATFORM_FEE,
    date,
    time,
    status: "pending",
    type: "request",
    createdAt: new Date().toISOString(),
  };
  setDb((d) =>
    editInquiry({ ...d, bookings: [...d.bookings, booking] }, id, (x) => ({
      ...x,
      bookingId: booking.id,
      declined: false,
      unreadByCustomer: true,
      messages: [
        ...x.messages,
        message("note", `${q.staffName} said yes: ${formatDate(date)}, ${formatTime(time)}, ${lkr(price)}`),
      ],
    })),
  );
  return { ok: true, value: undefined };
}

/** Takes back an offer nobody has paid for. The salon can accept again with new details. */
export function withdrawOffer(id: string): Result {
  const db = getDb();
  const q = db.inquiries.find((x) => x.id === id);
  const { state, booking } = q ? inquiryState(q, db.bookings) : {};
  if (!booking || state !== "offered") return fail("The customer has already paid, or the offer has ended.");
  setDb((d) =>
    editInquiry({ ...d, bookings: d.bookings.filter((b) => b.id !== booking.id) }, id, (x) => ({
      ...x,
      bookingId: undefined,
      unreadByCustomer: true,
      messages: [...x.messages, message("note", `${x.staffName} is changing the offer. Please wait.`)],
    })),
  );
  return { ok: true, value: undefined };
}

export const declineInquiry = (id: string) =>
  setDb((db) =>
    editInquiry(db, id, (q) => ({
      ...q,
      declined: true,
      bookingId: undefined,
      unreadByCustomer: true,
      messages: [...q.messages, message("note", `Sorry, ${q.staffName} can't do this one.`)],
    })),
  );

export function payOffer(id: string): Result {
  const db = getDb();
  const q = db.inquiries.find((x) => x.id === id);
  const { state, booking } = q ? inquiryState(q, db.bookings) : {};
  if (!q || !booking || state !== "offered") return fail("This offer has ended. Send a message to ask again.");
  if (db.customers.find((c) => c.id === q.customerId)?.status !== "active")
    return fail("This account has been suspended. Please contact support.");
  setDb((d) =>
    editInquiry(
      { ...d, bookings: d.bookings.map((b) => (b.id === booking.id ? { ...b, status: "confirmed" } : b)) },
      id,
      (x) => ({
        ...x,
        unreadBySalon: true,
        messages: [...x.messages, message("note", `Paid ${lkr(booking.price + booking.fee)}. The booking is confirmed.`)],
      }),
    ),
  );
  return { ok: true, value: undefined };
}

/* ---------- The barber's own calendar ---------- */

const DAY = 24 * 60;

const busyLabel = (x: Busy) =>
  x.booking ? x.booking.customerName : x.block!.kind === "closed" ? "Closed time" : x.block!.name || "A booking";

const addBlock = (block: Omit<Block, "id">): Block => {
  const made = { ...block, id: newId("b") };
  setDb((d) => ({ ...d, blocks: [...d.blocks, made] }));
  return made;
};

/** One tap on an empty time. */
export function fillSlot(salonId: string, staffId: string, date: string, time: string): Result<Block> {
  const start = toMinutes(time);
  if (overlapping(busyTimes(getDb(), salonId, staffId, date), start, start + SLOT_STEP))
    return fail("This time was just taken.");
  return {
    ok: true,
    value: addBlock({ salonId, staffId, date, time, duration: SLOT_STEP, kind: "phone", name: "" }),
  };
}

/** Someone sat down just now. Shortened if the next customer comes sooner than half an hour. */
export function walkInNow(salonId: string, staffId: string): Result<Block> {
  const date = todayKey();
  const now = nowMinutes();
  // Finished early means the chair is free again.
  const busy = busyTimes(getDb(), salonId, staffId, date).filter((x) => x.booking?.status !== "completed");
  const current = overlapping(busy, now, now + 1);
  if (current)
    return fail(
      current.block?.kind === "closed" ? "You are closed now. Tap \"I'm back\" first." : `${busyLabel(current)} is in the chair now.`,
    );
  const next = busy.find((x) => x.start > now);
  const end = Math.min(now + SLOT_STEP, next?.start ?? DAY, DAY - 1);
  if (end - now < 10) return fail(next ? `${busyLabel(next)} comes at ${formatTime(toTime(next.start))}.` : "The day is over.");
  return {
    ok: true,
    value: addBlock({ salonId, staffId, date, time: toTime(now), duration: end - now, kind: "walkin", name: "" }),
  };
}

export const updateBlock = (id: string, patch: Partial<Pick<Block, "name">>) =>
  setDb((d) => ({ ...d, blocks: d.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));

export const removeBlock = (id: string) => setDb((d) => ({ ...d, blocks: d.blocks.filter((b) => b.id !== id) }));

/** The cut is taking longer. */
export function addHalfHour(item: Busy): Result {
  const { salonId, staffId, date } = item.booking ?? item.block!;
  const next = overlapping(
    busyTimes(getDb(), salonId, staffId, date).filter((x) => x.id !== item.id),
    item.end,
    item.end + SLOT_STEP,
  );
  if (next) return fail(`${busyLabel(next)} is at ${formatTime(toTime(next.start))}.`);
  if (item.end + SLOT_STEP >= DAY) return fail("The day is over.");
  const longer = <T extends Booking | Block>(x: T): T => (x.id === item.id ? { ...x, duration: x.duration + SLOT_STEP } : x);
  setDb((d) => ({ ...d, bookings: d.bookings.map(longer), blocks: d.blocks.map(longer) }));
  return { ok: true, value: undefined };
}

/**
 * Closes from now for some minutes, or for the rest of the day with null. A later day closes whole.
 * Returns bookings inside that time, so the salon can call those customers.
 */
export function closeFor(salonId: string, staffIds: string[], date: string, minutes: number | null): Booking[] {
  const start = date === todayKey() ? nowMinutes() : 0;
  const duration = Math.min(minutes ?? DAY, DAY - start);
  const group = newId("g");
  const db = getDb();
  const hit = staffIds.flatMap((id) =>
    busyTimes(db, salonId, id, date).flatMap((x) =>
      x.booking && x.start >= start && x.start < start + duration ? [x.booking] : [],
    ),
  );
  setDb((d) => ({
    ...d,
    blocks: [
      ...d.blocks,
      ...staffIds.map((staffId) => ({
        ...{ id: newId("b"), salonId, staffId, date, time: toTime(start), duration, name: "", group },
        kind: "closed" as const,
      })),
    ],
  }));
  return hit;
}

export const reopen = (block: Block) =>
  setDb((d) => ({ ...d, blocks: d.blocks.filter((b) => b.id !== block.id && (!block.group || b.group !== block.group)) }));

/* ---------- Salons ---------- */

/**
 * Creates or updates a salon from the admin website builder. Its site at /s/{id}, marketplace
 * listing and owner login all come from this one record. The caller validates with `salonProblems`.
 */
export function saveSalon(salon: Salon, isNew: boolean, enquiryId?: string): Result {
  if (isNew && getDb().salons.some((s) => s.id === salon.id)) return fail("That web address is already in use.");
  if (salon.email && emailTaken(salon.email, salon.id)) return fail("That email already belongs to another account.");
  setDb((db) => ({
    ...db,
    salons: upsert(db.salons, salon),
    enquiries: db.enquiries.map((e) => (e.id === enquiryId ? { ...e, status: "accepted" } : e)),
  }));
  return { ok: true, value: undefined };
}

export const sendEnquiry = (input: Omit<Enquiry, "id" | "createdOn" | "status">) =>
  setDb((db) => ({
    ...db,
    enquiries: [{ ...input, id: newId("e"), createdOn: todayKey(), status: "new" }, ...db.enquiries],
  }));

export const setEnquiryStatus = (id: string, status: Enquiry["status"]) =>
  setDb((db) => ({ ...db, enquiries: db.enquiries.map((e) => (e.id === id ? { ...e, status } : e)) }));

export function updateSalon(id: string, patch: Partial<Salon>): Result {
  if (patch.email && emailTaken(patch.email, id)) return fail("That email is already in use.");
  setDb((db) => ({ ...db, salons: db.salons.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  return { ok: true, value: undefined };
}

export const setSalonStatus = (id: string, status: SalonStatus) => updateSalon(id, { status });

const editSalon = (id: string, fn: (s: Salon) => Salon) =>
  setDb((db) => ({ ...db, salons: db.salons.map((s) => (s.id === id ? fn(s) : s)) }));

const upsert = <T extends { id: string }>(items: T[], item: T) =>
  items.some((i) => i.id === item.id) ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item];

/** `staffIds` are the people who perform the service. */
export const saveService = (salonId: string, service: Service, staffIds: string[]) =>
  editSalon(salonId, (s) => ({
    ...s,
    services: upsert(s.services, service),
    staff: s.staff.map((m) => {
      const others = m.serviceIds.filter((x) => x !== service.id);
      return { ...m, serviceIds: staffIds.includes(m.id) ? [...others, service.id] : others };
    }),
  }));

export const deleteService = (salonId: string, serviceId: string) =>
  editSalon(salonId, (s) => ({
    ...s,
    services: s.services.filter((x) => x.id !== serviceId),
    staff: s.staff.map((m) => ({ ...m, serviceIds: m.serviceIds.filter((x) => x !== serviceId) })),
  }));

export const saveStaff = (salonId: string, member: Staff) =>
  editSalon(salonId, (s) => ({ ...s, staff: upsert(s.staff, member) }));

export const deleteStaff = (salonId: string, staffId: string) =>
  editSalon(salonId, (s) => ({ ...s, staff: s.staff.filter((m) => m.id !== staffId) }));

/* ---------- Derived figures ---------- */

export const isActive = (b: Booking) => b.status === "confirmed" || isOfferLive(b);
/** Bookings that count as income: accepted by the salon and not cancelled. */
export const isEarning = (b: Booking) => b.status === "confirmed" || b.status === "completed";
export const hasStarted = (b: Booking) => startsInPast(b.date, b.time);
export const isUpcoming = (b: Booking) => isActive(b) && !hasStarted(b);
export const lastBookableDay = () => addDays(todayKey(), 60);
