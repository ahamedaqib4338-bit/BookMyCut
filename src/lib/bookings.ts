import type { Tables } from "./supabase/types";
import type { Block, Booking, Gender, Inquiry, Message } from "./types";

/* Turns database rows into the app's bookings, calendar entries and inquiries. `salonId` is the web address, as everywhere else. */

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

export const bookingRef = (b: Booking) => b.reference ?? b.id;

export const toMessage = (m: Pick<Tables<"messages">, "sender" | "text" | "created_at">): Message => ({
  from: m.sender as Message["from"],
  text: m.text,
  at: m.created_at,
});

export const toInquiry = (q: Omit<Tables<"inquiries">, "salon_id">, salonId: string, messages: Message[]): Inquiry => ({
  id: q.id,
  salonId,
  customerId: q.customer_id,
  serviceId: q.service_id ?? "",
  staffId: q.staff_id ?? "",
  salonName: q.salon_name,
  customerName: q.customer_name,
  gender: q.gender as Gender,
  phone: q.customer_phone,
  serviceName: q.service_name,
  staffName: q.staff_name,
  price: q.price,
  duration: q.duration,
  date: q.date,
  time: hhmm(q.start_time),
  messages,
  declined: q.declined,
  bookingId: q.booking_id ?? undefined,
  unreadBySalon: q.unread_by_salon,
  unreadByCustomer: q.unread_by_customer,
  createdAt: q.created_at,
});
