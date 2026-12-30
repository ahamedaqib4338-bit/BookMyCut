import type { Block, Booking, Database, PublicSalon, Service } from "./types";
import { fromKey, nowMinutes, todayKey, toMinutes, toTime } from "./format";

export const SLOT_STEP = 30;
/** An accepted inquiry holds its time this long while the customer pays. */
export const OFFER_HOURS = 24;

/** Haircuts are booked at once. Everything else starts with an inquiry, unless the salon says otherwise. */
export const isInstant = (s: Pick<Service, "name" | "category" | "instant">) =>
  s.instant ?? (/^(hair|mens)$/.test(s.category) && /\b(hair)?cuts?\b|\bfade|\bfringe/i.test(s.name));

export const startsInPast = (date: string, time: string) => {
  const today = todayKey();
  return date < today || (date === today && toMinutes(time) <= nowMinutes());
};

/** Accepted by the salon, still waiting for payment, and not out of time. */
export const isOfferLive = (b: Booking) =>
  b.status === "pending" &&
  Date.now() - Date.parse(b.createdAt) < OFFER_HOURS * 3_600_000 &&
  !startsInPast(b.date, b.time);

const holdsTime = (b: Booking) => b.status === "confirmed" || b.status === "completed" || isOfferLive(b);

export type Diary = Pick<Database, "bookings" | "blocks">;

export type Busy = { id: string; start: number; end: number } & (
  | { booking: Booking; block?: undefined }
  | { block: Block; booking?: undefined }
);

/** Everything in one person's calendar that day, in order. The one source for what is taken. */
export function busyTimes({ bookings, blocks }: Diary, salonId: string, staffId: string, date: string): Busy[] {
  const mine = (x: Booking | Block) => x.salonId === salonId && x.staffId === staffId && x.date === date;
  const span = (x: Booking | Block) => ({
    id: x.id,
    start: toMinutes(x.time),
    end: toMinutes(x.time) + x.duration,
  });
  return [
    ...bookings.filter((b) => mine(b) && holdsTime(b)).map((booking) => ({ ...span(booking), booking })),
    ...blocks.filter(mine).map((block) => ({ ...span(block), block })),
  ].sort((a, b) => a.start - b.start);
}

export const overlapping = (busy: Busy[], start: number, end: number) =>
  busy.find((x) => start < x.end && end > x.start);

/** The hours a person can work that day, or null on a day off. */
export function shiftOn(salon: PublicSalon, staffId: string, date: string) {
  const day = fromKey(date).getDay();
  const hours = salon.hours[day];
  const person = salon.staff.find((s) => s.id === staffId);
  if (hours.closed || !person?.days.includes(day)) return null;
  const open = toMinutes(hours.open);
  const start = Math.max(open, toMinutes(person.start));
  const end = Math.min(toMinutes(hours.close), toMinutes(person.end));
  return start < end ? { open, start, end } : null;
}

/** First minute that can be booked online today. */
export function firstOnline(salon: PublicSalon, now: number) {
  const open = toMinutes(salon.hours[fromKey(todayKey()).getDay()].open);
  const running = open + Math.floor((now - open) / SLOT_STEP) * SLOT_STEP;
  return Math.max(now + 1, running + salon.leadSlots * SLOT_STEP);
}

export interface Slot {
  time: string;
  /** Staff who are free for the whole appointment */
  staffIds: string[];
}

interface SlotQuery {
  salon: PublicSalon;
  staffIds: string[];
  duration: number;
  date: string;
  diary: Diary;
  /** Booking being rescheduled, so it doesn't block itself */
  ignoreId?: string;
  /** The salon choosing for itself, so times kept for walk-ins are allowed */
  bySalon?: boolean;
  includePast?: boolean;
}

/** Works out open slots from salon hours, staff shifts, bookings and time the salon filled itself. */
export function getSlots({ salon, staffIds, duration, date, diary, ignoreId, bySalon, includePast }: SlotQuery): Slot[] {
  const today = todayKey();
  if (!includePast && date < today) return [];
  const earliest =
    includePast || date !== today ? 0 : bySalon ? nowMinutes() + 1 : firstOnline(salon, nowMinutes());

  const people = salon.staff.flatMap((s) => {
    const shift = staffIds.includes(s.id) ? shiftOn(salon, s.id, date) : null;
    return shift
      ? [{ id: s.id, shift, busy: busyTimes(diary, salon.id, s.id, date).filter((x) => x.id !== ignoreId) }]
      : [];
  });
  if (!people.length) return [];

  const slots: Slot[] = [];
  const last = Math.max(...people.map((p) => p.shift.end));
  for (let t = people[0].shift.open; t + duration <= last; t += SLOT_STEP) {
    if (t < earliest) continue;
    const free = people.filter(
      ({ shift, busy }) => t >= shift.start && t + duration <= shift.end && !overlapping(busy, t, t + duration),
    );
    if (free.length) slots.push({ time: toTime(t), staffIds: free.map((p) => p.id) });
  }
  return slots;
}

export const staffForService = (salon: PublicSalon, serviceId: string) =>
  salon.staff.filter((s) => s.serviceIds.includes(serviceId));
