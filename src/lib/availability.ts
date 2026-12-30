import type { Booking, PublicSalon } from "./types";
import { fromKey, nowMinutes, todayKey, toMinutes, toTime } from "./format";

const SLOT_STEP = 30;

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
  bookings: Booking[];
  /** Booking being rescheduled, so it doesn't block itself */
  ignoreId?: string;
  includePast?: boolean;
}

/** Works out open slots from salon hours, staff shifts and existing bookings. */
export function getSlots({ salon, staffIds, duration, date, bookings, ignoreId, includePast }: SlotQuery): Slot[] {
  const today = todayKey();
  if (!includePast && date < today) return [];
  const weekday = fromKey(date).getDay();
  const hours = salon.hours[weekday];
  if (hours.closed) return [];

  const staff = salon.staff.filter((s) => staffIds.includes(s.id) && s.days.includes(weekday));
  if (!staff.length) return [];

  const taken = bookings.filter(
    (b) =>
      b.salonId === salon.id &&
      b.date === date &&
      b.id !== ignoreId &&
      b.status !== "cancelled" &&
      b.status !== "rejected",
  );
  const earliest = !includePast && date === today ? nowMinutes() : -1;
  const slots: Slot[] = [];

  for (let t = toMinutes(hours.open); t + duration <= toMinutes(hours.close); t += SLOT_STEP) {
    if (t <= earliest) continue;
    const end = t + duration;
    const free = staff.filter(
      (s) =>
        t >= toMinutes(s.start) &&
        end <= toMinutes(s.end) &&
        !taken.some((b) => {
          const start = toMinutes(b.time);
          return b.staffId === s.id && t < start + b.duration && end > start;
        }),
    );
    if (free.length) slots.push({ time: toTime(t), staffIds: free.map((s) => s.id) });
  }
  return slots;
}

export const staffForService = (salon: PublicSalon, serviceId: string) =>
  salon.staff.filter((s) => s.serviceIds.includes(serviceId));
