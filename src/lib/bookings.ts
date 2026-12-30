import type { Tables } from "./supabase/types";
import type { Block, Booking } from "./types";

/* Turns database rows into the app's bookings and calendar entries. `salonId` is the web address, as everywhere else. */

const hhmm = (t: string) => t.slice(0, 5); // the database adds seconds

export type BookingRow = Omit<Tables<"bookings">, "during" | "salon_id">;

export const toBooking = (b: BookingRow, salonId: string): Booking => ({
  id: b.id,
  reference: b.reference,
  salonId,
  customerId: b.customer_id ?? "",
  phone: b.customer_phone,
  serviceId: b.service_id ?? "",
  staffId: b.staff_id ?? "",
  salonName: b.salon_name,
  customerName: b.customer_name,
  serviceName: b.service_name,
  staffName: b.staff_name,
  duration: b.duration,
  price: b.price,
  fee: b.fee,
  date: b.date,
  time: hhmm(b.start_time),
  status: b.status,
  type: b.type,
  createdAt: b.created_at,
});

export type BlockRow = Omit<Tables<"blocks">, "during" | "salon_id" | "created_at">;

export const toBlock = (k: BlockRow, salonId: string): Block => ({
  id: k.id,
  salonId,
  staffId: k.staff_id,
  date: k.date,
  time: hhmm(k.start_time),
  duration: k.duration,
  kind: k.kind as Block["kind"],
  name: k.name,
  group: k.group_id ?? undefined,
});

/** Shown to people. Visits agreed by inquiry are still in the browser, where the id is the reference. */
export const bookingRef = (b: Booking) => b.reference ?? b.id;

/**
 * Visits agreed by inquiry stay in the browser until chat moves to the database. They hold real people's time,
 * so they join the database's bookings here. The sample data has short ids and is left out.
 */
export const isReal = (x: { staffId: string }) => x.staffId.length === 36;
export const agreedHere = (bookings: Booking[]) => bookings.filter((b) => b.type === "request" && isReal(b));
