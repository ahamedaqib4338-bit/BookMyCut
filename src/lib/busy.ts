import { createClient } from "./supabase/client";
import type { Block, Booking } from "./types";

const busyId = (staffId: string, date: string, time: string) => `${staffId}/${date}/${time}`;

/** The entry a booking has in `loadBusy`, so moving it doesn't clash with itself. */
export const busyIdOf = (b: Booking) => busyId(b.staffId, b.date, b.time);

/** When each person at a salon is taken, without saying by whom. Null if it couldn't be loaded. */
export async function loadBusy(salonId: string): Promise<Block[] | null> {
  const { data, error } = await createClient().rpc("busy_times", { p_slug: salonId });
  if (error) return null;
  return (data as { staff: string; date: string; time: string; duration: number }[]).map((x) => ({
    id: busyId(x.staff, x.date, x.time),
    salonId,
    staffId: x.staff,
    date: x.date,
    time: x.time,
    duration: x.duration,
    kind: "closed",
    name: "",
  }));
}
