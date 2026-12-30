import { toBlock, toBooking } from "./bookings";
import { addDays, todayKey } from "./format";
import { createClient } from "./supabase/server";
import type { Block, Booking } from "./types";

/* Bookings and calendars, read on the server. The access rules decide what each person gets back. */

const PAGE = 1000; // the most Supabase returns in one request

async function everyRow<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error) throw new Error(`Could not load the bookings: ${error.message}`);
    rows.push(...data!);
    if (data!.length < PAGE) return rows;
  }
}

const BOOKING = `id, reference, customer_id, customer_phone, service_id, staff_id, salon_name, customer_name,
  service_name, staff_name, duration, price, fee, date, start_time, status, type, created_at, salon_id, salons(slug)` as const;

/** Newest first. An administrator can leave out `only` to get every booking. */
export async function getBookings(only?: { customer: string } | { salons: string[] }): Promise<Booking[]> {
  const supabase = await createClient();
  const rows = await everyRow((from, to) => {
    const query = supabase.from("bookings").select(BOOKING);
    const mine = !only ? query : "customer" in only ? query.eq("customer_id", only.customer) : query.in("salon_id", only.salons);
    return mine.order("created_at", { ascending: false }).order("id").range(from, to);
  });
  // A salon that is no longer live is hidden from its customers, so its address is missing.
  return rows.map(({ salons, salon_id, ...b }) => toBooking(b, salons?.slug ?? salon_id));
}

/** Phone bookings, walk-ins and closed time from the last month on. */
export async function getBlocks(salons: { id: string; dbId: string }[]): Promise<Block[]> {
  const supabase = await createClient();
  const rows = await everyRow((from, to) =>
    supabase
      .from("blocks")
      .select("id, salon_id, staff_id, date, start_time, duration, kind, name, group_id")
      .in("salon_id", salons.map((s) => s.dbId))
      .gte("date", addDays(todayKey(), -31))
      .order("date")
      .order("id")
      .range(from, to),
  );
  return rows.map(({ salon_id, ...k }) => toBlock(k, salons.find((s) => s.dbId === salon_id)!.id));
}
