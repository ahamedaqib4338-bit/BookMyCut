"use client";

import type {
  Block,
  Booking,
  BookingStatus,
  Customer,
  Database,
  Gender,
  Inquiry,
  Message,
  PublicSalon,
  Session,
} from "./types";
import {
  busyTimes,
  getSlots,
  isOfferLive,
  overlapping,
  SLOT_STEP,
  staffForService,
  startsInPast,
  type Busy,
  type Diary,
} from "./availability";
import { addDays, formatDate, formatTime, lkr, nowMinutes, PLATFORM_FEE, todayKey, toMinutes, toTime } from "./format";
import { getDb, setDb } from "./store";
import type { Viewer } from "./viewer";

export type Result<T = undefined> = { ok: true; value: T } | { ok: false; error: string };
export const fail = (error: string) => ({ ok: false as const, error });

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
    const salon = salons.find((s) => s.slug === current) ?? salons[0];
    const session: Session = role === "admin" ? { role } : { role, salonId: salon.slug, salonName: salon.name };
    return { ...db, session };
  });
}

export const viewAsSalon = (salonId: string, salonName: string) =>
  setDb((db) => ({ ...db, session: { role: "owner", salonId, salonName } }));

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

/* Bookings are in the database. These serve the practice page, and visits agreed by inquiry until chat moves too. */

const freshBookingId = (db: Database) => {
  let id: string;
  do id = `SC-${20000 + Math.floor(Math.random() * 80000)}`;
  while (db.bookings.some((b) => b.id === id));
  return id;
};

export const setBookingStatus = (id: string, status: BookingStatus) =>
  setDb((db) => ({ ...db, bookings: db.bookings.map((b) => (b.id === id ? { ...b, status } : b)) }));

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
export function sendInquiry(salon: PublicSalon, input: InquiryInput, diary: Diary): Result<Inquiry> {
  const db = getDb();
  const service = salon.services.find((s) => s.id === input.serviceId);
  const staff = service && staffForService(salon, service.id).find((s) => s.id === input.staffId);
  const customer = db.customers.find((c) => c.id === input.customerId);
  if (!service || !staff || !customer) return fail("This service is no longer available. Please choose another.");
  if (customer.status === "suspended") return fail("This account has been suspended. Please contact support.");
  const free = getSlots({ salon, staffIds: [staff.id], duration: service.duration, date: input.date, diary });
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
export function acceptInquiry(
  salon: PublicSalon,
  id: string,
  { date, time, duration, price }: Offer,
  diary: Diary,
): Result {
  const db = getDb();
  const q = db.inquiries.find((x) => x.id === id);
  if (!q) return fail("This inquiry is no longer here.");
  const { state } = inquiryState(q, db.bookings);
  if (state === "offered" || state === "booked") return fail("You already accepted this.");
  if (!Number.isInteger(price) || price < 100 || price > 1000000) return fail("Enter a price of LKR 100 or more.");
  const free = getSlots({ salon, staffIds: [q.staffId], duration, date, diary, bySalon: true });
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

/* ---------- The practice page's calendar ---------- */

/* The real one is in the database, with the same rules: see supabase/migrations. */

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
export function addHalfHour(item: Busy, diary: Diary = getDb()): Result {
  const { salonId, staffId, date } = item.booking ?? item.block!;
  const next = overlapping(
    busyTimes(diary, salonId, staffId, date).filter((x) => x.id !== item.id),
    item.end,
    item.end + SLOT_STEP,
  );
  if (next) return fail(`${busyLabel(next)} is at ${formatTime(toTime(next.start))}.`);
  if (item.end + SLOT_STEP >= DAY) return fail("The day is over.");
  const longer = <T extends Booking | Block>(x: T): T => (x.id === item.id ? { ...x, duration: x.duration + SLOT_STEP } : x);
  setDb((d) => ({ ...d, bookings: d.bookings.map(longer), blocks: d.blocks.map(longer) }));
  return { ok: true, value: undefined };
}

/** From now, or the whole of a later day. */
const closure = (date: string, minutes: number | null) => {
  const start = date === todayKey() ? nowMinutes() : 0;
  return { start, duration: Math.min(minutes ?? DAY, DAY - start) };
};

export function bookedWithin(
  diary: Diary,
  salonId: string,
  staffIds: string[],
  date: string,
  minutes: number | null,
): Booking[] {
  const { start, duration } = closure(date, minutes);
  return staffIds.flatMap((id) =>
    busyTimes(diary, salonId, id, date).flatMap((x) =>
      x.booking && x.start >= start && x.start < start + duration ? [x.booking] : [],
    ),
  );
}

/**
 * Closes from now for some minutes, or for the rest of the day with null. A later day closes whole.
 * Returns bookings inside that time, so the salon can call those customers.
 */
export function closeFor(salonId: string, staffIds: string[], date: string, minutes: number | null): Booking[] {
  const { start, duration } = closure(date, minutes);
  const group = newId("g");
  const hit = bookedWithin(getDb(), salonId, staffIds, date, minutes);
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

const upsert = <T extends { id: string }>(items: T[], item: T) =>
  items.some((i) => i.id === item.id) ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item];

/* ---------- Derived figures ---------- */

export const isActive = (b: Booking) => b.status === "confirmed" || isOfferLive(b);
/** Bookings that count as income: accepted by the salon and not cancelled. */
export const isEarning = (b: Booking) => b.status === "confirmed" || b.status === "completed";
export const hasStarted = (b: Booking) => startsInPast(b.date, b.time);
export const isUpcoming = (b: Booking) => isActive(b) && !hasStarted(b);
export const lastBookableDay = () => addDays(todayKey(), 60);
