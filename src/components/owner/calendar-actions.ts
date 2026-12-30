import {
  addHalfHour,
  bookedWithin,
  closeFor,
  fail,
  fillSlot,
  removeBlock,
  reopen,
  setBookingStatus,
  updateBlock,
  walkInNow,
  type Result,
} from "@/lib/actions";
import type { Busy, Diary } from "@/lib/availability";
import { agreedHere, toBooking } from "@/lib/bookings";
import { createClient, problem } from "@/lib/supabase/client";
import type { Block, Booking, OwnerSalon } from "@/lib/types";

/** What a barber can do in the calendar. The practice page does it in the browser, everyone else in the database. */
export interface CalendarActions {
  /** These two give back the new entry's id, to undo it. */
  fill(staffId: string, date: string, time: string): Promise<Result<string>>;
  walkIn(staffId: string): Promise<Result<string>>;
  rename(id: string, name: string): Promise<Result>;
  remove(id: string): Promise<Result>;
  longer(item: Busy): Promise<Result>;
  /** Gives back the bookings inside that time. */
  close(staffIds: string[], date: string, minutes: number | null): Promise<Result<Booking[]>>;
  reopen(block: Block): Promise<Result>;
  setStatus(booking: Booking, status: "completed" | "cancelled"): Promise<Result>;
}

const done: Result = { ok: true, value: undefined };
const idOf = (r: Result<Block>): Result<string> => (r.ok ? { ok: true, value: r.value.id } : r);

export const practiceActions = (salonId: string): CalendarActions => ({
  fill: async (staffId, date, time) => idOf(fillSlot(salonId, staffId, date, time)),
  walkIn: async (staffId) => idOf(walkInNow(salonId, staffId)),
  rename: async (id, name) => (updateBlock(id, { name }), done),
  remove: async (id) => (removeBlock(id), done),
  longer: async (item) => addHalfHour(item),
  close: async (staffIds, date, minutes) => ({ ok: true, value: closeFor(salonId, staffIds, date, minutes) }),
  reopen: async (block) => (reopen(block), done),
  setStatus: async (booking, status) => (setBookingStatus(booking.id, status), done),
});

export function liveActions(salon: OwnerSalon, diary: Diary, refresh: () => void): CalendarActions {
  const supabase = createClient();
  async function send<T, V>(
    request: PromiseLike<{ data: T | null; error: { code?: string; message: string } | null }>,
    value: (data: T) => V,
  ): Promise<Result<V>> {
    const { data, error } = await request;
    // Also after a refusal: it means this screen is out of date.
    refresh();
    return error ? fail(problem(error)) : { ok: true, value: value(data as T) };
  }
  const nothing = () => undefined;
  return {
    fill: (staffId, date, time) =>
      send(supabase.rpc("fill_time", { p_staff: staffId, p_date: date, p_time: time }), (id) => id),
    walkIn: (staffId) => send(supabase.rpc("walk_in", { p_staff: staffId }), (id) => id),
    rename: (id, name) => send(supabase.from("blocks").update({ name }).eq("id", id), nothing),
    remove: (id) => send(supabase.from("blocks").delete().eq("id", id), nothing),
    longer: async (item) =>
      item.booking?.type === "request"
        ? addHalfHour(item, diary)
        : send(supabase.rpc("add_half_hour", { p_id: item.id }), nothing),
    close: (staffIds, date, minutes) =>
      send(supabase.rpc("close_time", { p_staff: staffIds, p_date: date, p_minutes: minutes! }), (rows) => [
        ...rows.map((b) => toBooking(b, salon.id)),
        ...bookedWithin({ bookings: agreedHere(diary.bookings), blocks: [] }, salon.id, staffIds, date, minutes),
      ]),
    reopen: (block) => {
      const entries = supabase.from("blocks").delete();
      return send(block.group ? entries.eq("group_id", block.group) : entries.eq("id", block.id), nothing);
    },
    setStatus: async (booking, status) =>
      booking.type === "request"
        ? (setBookingStatus(booking.id, status), done)
        : send(supabase.rpc("set_booking_status", { p_booking: booking.id, p_status: status }), nothing),
  };
}
