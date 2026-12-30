import { cache } from "react";
import { createClient } from "./supabase/server";
import type { PublicSalon, SalonListing } from "./types";

/*
 * Salons as the public pages need them, read from the database. Its access rules decide what comes
 * back: everyone gets live salons, while admins and a salon's own team also get theirs before it's live.
 * `id` is the web address (slug), as everywhere else in the app.
 */

const CARD = "slug, name, city, area, cover, rating, review_count, featured, status";
const FULL = `${CARD}, tagline, description, address, phone, email, gallery, theme,
  salon_hours(weekday, opens, closes, closed),
  services(id, name, description, category, price, duration),
  staff(id, name, title, days, starts, ends, staff_services(service_id)),
  reviews(author, rating, service, text)` as const;

/** Live salons with just enough for cards, search and filters. */
export const getSalonListings = cache(async (): Promise<SalonListing[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("salons")
    .select(`${CARD}, services(id, name, category, price)`)
    .eq("status", "approved")
    .order("name")
    .order("position", { referencedTable: "services" });
  if (error) throw new Error(`Could not load the salons: ${error.message}`);
  return data.map(({ slug, review_count, ...s }) => ({
    ...s,
    id: slug,
    reviewCount: review_count,
  }));
});

// Takes the client rather than being async: awaiting a query runs it before a filter can be added.
const fullSalons = (supabase: Awaited<ReturnType<typeof createClient>>) =>
  supabase
    .from("salons")
    .select(FULL)
    .order("position", { referencedTable: "services" })
    .order("position", { referencedTable: "staff" })
    .order("created_at", { referencedTable: "reviews", ascending: false })
    .limit(20, { referencedTable: "reviews" });
type Row = NonNullable<Awaited<ReturnType<typeof fullSalons>>["data"]>[number];

/** Until salons can store their own, as in stage 4 of docs/supabase-plan.md. */
const LEAD_SLOTS = 2;

const hhmm = (t: string) => t.slice(0, 5); // the database adds seconds

function toSalon({ slug, review_count, salon_hours, staff, ...s }: Row): PublicSalon {
  return {
    ...s,
    id: slug,
    reviewCount: review_count,
    leadSlots: LEAD_SLOTS,
    hours: Array.from({ length: 7 }, (_, day) => {
      const h = salon_hours.find((x) => x.weekday === day);
      return h
        ? { open: hhmm(h.opens), close: hhmm(h.closes), closed: h.closed }
        : { open: "09:00", close: "17:00", closed: true };
    }),
    staff: staff.map(({ starts, ends, staff_services, ...m }) => ({
      ...m,
      start: hhmm(starts),
      end: hhmm(ends),
      serviceIds: staff_services.map((x) => x.service_id),
    })),
  };
}

/** One salon by its web address, or null if it doesn't exist or this visitor may not see it. */
export const getSalon = cache(async (slug: string): Promise<PublicSalon | null> => {
  const { data, error } = await fullSalons(await createClient()).eq("slug", slug).maybeSingle();
  if (error) throw new Error(`Could not load the salon: ${error.message}`);
  return data && toSalon(data);
});

/** Every live salon in full, for moving bookings. Bookings are still in the browser, so the server can't narrow it yet. */
export async function getLiveSalons(): Promise<PublicSalon[]> {
  const { data, error } = await fullSalons(await createClient()).eq("status", "approved");
  if (error) throw new Error(`Could not load the salons: ${error.message}`);
  return data.map(toSalon);
}
