"use client";

import type { Booking, BookingStatus, Customer, Enquiry, Role, Salon, SalonStatus, Service, Staff } from "./types";
import { getSlots, staffForService } from "./availability";
import { addDays, nowMinutes, PLATFORM_FEE, todayKey, toMinutes } from "./format";
import { getDb, setDb } from "./store";
import { ADMIN_EMAIL, DEMO_CUSTOMER_ID, DEMO_SALON_ID } from "@/data/seed";

type Result<T = undefined> = { ok: true; value: T } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });

export const newId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`;

/* ---------- Session ---------- */

export const HOME: Record<Role, string> = { customer: "/account", owner: "/owner", admin: "/admin" };

export function switchRole(role: Role | null) {
  setDb((db) => ({
    ...db,
    session:
      role === "customer"
        ? { role, customerId: DEMO_CUSTOMER_ID }
        : role === "owner"
          ? { role, salonId: DEMO_SALON_ID }
          : role && { role },
  }));
}

export const viewAsSalon = (salonId: string) => setDb((db) => ({ ...db, session: { role: "owner", salonId } }));

export function login(email: string): Result<Role> {
  const e = email.trim().toLowerCase();
  const db = getDb();
  if (e === ADMIN_EMAIL) {
    switchRole("admin");
    return { ok: true, value: "admin" };
  }
  const customer = db.customers.find((c) => c.email.toLowerCase() === e);
  if (customer) {
    if (customer.status === "suspended") return fail("This account has been suspended. Please contact support.");
    setDb((d) => ({ ...d, session: { role: "customer", customerId: customer.id } }));
    return { ok: true, value: "customer" };
  }
  const salon = db.salons.find((s) => s.email.toLowerCase() === e);
  if (salon) {
    viewAsSalon(salon.id);
    return { ok: true, value: "owner" };
  }
  return fail("We couldn't find an account with that email. Check it or sign up.");
}

export const logout = () => setDb((db) => ({ ...db, session: null }));

const emailTaken = (email: string, exceptId?: string) => {
  const e = email.trim().toLowerCase();
  const db = getDb();
  return (
    e === ADMIN_EMAIL ||
    db.customers.some((c) => c.id !== exceptId && c.email.toLowerCase() === e) ||
    db.salons.some((s) => s.id !== exceptId && s.email.toLowerCase() === e)
  );
};

/* ---------- Customers ---------- */

export function signUpCustomer(input: Pick<Customer, "name" | "email" | "phone" | "city">): Result<string> {
  if (emailTaken(input.email)) return fail("An account with this email already exists. Try logging in.");
  const customer: Customer = { ...input, id: newId("c"), joinedOn: todayKey(), status: "active" };
  setDb((db) => ({
    ...db,
    customers: [...db.customers, customer],
    session: { role: "customer", customerId: customer.id },
  }));
  return { ok: true, value: customer.id };
}

export function updateCustomer(id: string, patch: Partial<Customer>): Result {
  if (patch.email && emailTaken(patch.email, id)) return fail("That email is already in use.");
  setDb((db) => ({ ...db, customers: db.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  return { ok: true, value: undefined };
}

/* ---------- Bookings ---------- */

export interface BookingInput {
  salonId: string;
  serviceId: string;
  /** null = any available stylist */
  staffId: string | null;
  customerId: string;
  date: string;
  time: string;
  type: Booking["type"];
}

export function createBooking(input: BookingInput): Result<Booking> {
  const db = getDb();
  const salon = db.salons.find((s) => s.id === input.salonId && s.status === "approved");
  const service = salon?.services.find((s) => s.id === input.serviceId);
  const customer = db.customers.find((c) => c.id === input.customerId);
  if (!salon || !service || !customer) return fail("This service is no longer available. Please choose another.");
  // They may have been suspended after signing in.
  if (customer.status === "suspended") return fail("This account has been suspended. Please contact support.");

  // Check again at the last moment: the slot may have gone in another tab.
  const staffIds = input.staffId ? [input.staffId] : staffForService(salon, service.id).map((s) => s.id);
  const slot = getSlots({
    salon,
    staffIds,
    duration: service.duration,
    date: input.date,
    bookings: db.bookings,
  }).find((s) => s.time === input.time);
  if (!slot) return fail("That time has just been taken. Please pick another slot.");
  const staff = salon.staff.find((s) => s.id === slot.staffIds[0])!;

  const instant = input.type === "instant" && salon.bookingMode === "auto";
  let id: string;
  do id = `SC-${20000 + Math.floor(Math.random() * 80000)}`;
  while (db.bookings.some((b) => b.id === id));

  const booking: Booking = {
    id,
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
    status: instant ? "confirmed" : "pending",
    type: instant ? "instant" : "request",
    createdAt: new Date().toISOString(),
  };
  setDb((d) => ({ ...d, bookings: [...d.bookings, booking] }));
  return { ok: true, value: booking };
}

export const setBookingStatus = (id: string, status: BookingStatus) =>
  setDb((db) => ({ ...db, bookings: db.bookings.map((b) => (b.id === id ? { ...b, status } : b)) }));

/** Moving a confirmed visit needs fresh approval at salons that approve manually. */
export function rescheduleBooking(id: string, date: string, time: string): Result<BookingStatus> {
  const db = getDb();
  const booking = db.bookings.find((b) => b.id === id);
  const salon = db.salons.find((s) => s.id === booking?.salonId);
  if (!booking || !salon || !isUpcoming(booking)) return fail("This booking can no longer be changed.");
  const free = getSlots({
    salon,
    staffIds: [booking.staffId],
    duration: booking.duration,
    date,
    bookings: db.bookings,
    ignoreId: id,
  }).some((s) => s.time === time);
  if (!free) return fail("That time has just been taken. Please pick another slot.");
  const status: BookingStatus = salon.bookingMode === "manual" ? "pending" : booking.status;
  setDb((d) => ({ ...d, bookings: d.bookings.map((b) => (b.id === id ? { ...b, date, time, status } : b)) }));
  return { ok: true, value: status };
}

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

export const isActive = (b: Booking) => b.status === "pending" || b.status === "confirmed";
/** Bookings that count as income: accepted by the salon and not cancelled. */
export const isEarning = (b: Booking) => b.status === "confirmed" || b.status === "completed";
export const hasStarted = (b: Booking) => {
  const today = todayKey();
  return b.date < today || (b.date === today && toMinutes(b.time) <= nowMinutes());
};
export const isUpcoming = (b: Booking) => isActive(b) && !hasStarted(b);
export const lastBookableDay = () => addDays(todayKey(), 60);
