import { cache } from "react";
import { createClient } from "./supabase/server";
import type { AdminSalon, OwnerSalon, PublicSalon, SalonListing } from "./types";

/*
 * Salons as the public pages need them, read from the database. Its access rules decide what comes
 * back: everyone gets live salons, while admins and a salon's own team also get theirs before it's live.
 * `id` is the web address (slug), as everywhere else in the app.
 */

const CARD = "slug, name, city, area, cover, rating, review_count, featured, status";
const FULL = `${CARD}, tagline, description, address, phone, email, gallery, theme, lead_slots,
  salon_hours(weekday, opens, closes, closed),
  services(id, name, description, category, price, duration, instant),
  staff(id, name, title, days, starts, ends, staff_services(service_id)),
  reviews(author, rating, service, text)` as const;

const toService = <T extends { instant: boolean | null }>(s: T) => ({ ...s, instant: s.instant ?? undefined });

/** Live salons with just enough for cards, search and filters. */
export const getSalonListings = cache(async (): Promise<SalonListing[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("salons")
    .select(`${CARD}, services(id, name, category, price, instant)`)
    .eq("status", "approved")
    .order("name")
    .order("position", { referencedTable: "services" });
  if (error) throw new Error(`Could not load the salons: ${error.message}`);
  return data.map(({ slug, review_count, services, ...s }) => ({
    ...s,
    id: slug,
    reviewCount: review_count,
    services: services.map(toService),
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

const hhmm = (t: string) => t.slice(0, 5); // the database adds seconds

function toSalon({ slug, review_count, lead_slots, salon_hours, services, staff, ...s }: Row): PublicSalon {
  return {
    ...s,
    id: slug,
    reviewCount: review_count,
    leadSlots: lead_slots,
    services: services.map(toService),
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

/** The live ones among these salons, in full, for moving bookings. */
export async function getLiveSalons(slugs: string[]): Promise<PublicSalon[]> {
  if (!slugs.length) return [];
  const { data, error } = await fullSalons(await createClient()).eq("status", "approved").in("slug", slugs);
  if (error) throw new Error(`Could not load the salons: ${error.message}`);
  return data.map(toSalon);
}

/** The salons this owner manages, live or not. */
export async function getOwnerSalons(slugs: string[]): Promise<OwnerSalon[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("salons")
    .select(`uuid:id, ${FULL}`)
    .in("slug", slugs)
    .order("position", { referencedTable: "services" })
    .order("position", { referencedTable: "staff" })
    .limit(20, { referencedTable: "reviews" });
  if (error) throw new Error(`Could not load your salon: ${error.message}`);
  return data.map(({ uuid, ...row }) => ({ ...toSalon(row), dbId: uuid }));
}

/** Every salon with its verification details, newest first. Only administrators get those details back. */
export async function getAdminSalons(): Promise<AdminSalon[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("salons")
    .select(
      `uuid:id, created_at, ${FULL},
      salon_private(owner_name, owner_email, registration_no, registration_checked, owner_checked, premises_checked)`,
    )
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "services" })
    .order("position", { referencedTable: "staff" })
    .limit(20, { referencedTable: "reviews" });
  if (error) throw new Error(`Could not load the salons: ${error.message}`);
  return data.map(({ uuid, created_at, salon_private: p, ...row }) => ({
    ...toSalon(row),
    dbId: uuid,
    publicEmail: row.email,
    email: p?.owner_email ?? "",
    ownerName: p?.owner_name ?? "",
    registrationNo: p?.registration_no ?? "",
    checks: {
      registration: !!p?.registration_checked,
      owner: !!p?.owner_checked,
      premises: !!p?.premises_checked,
    },
    registeredOn: created_at.slice(0, 10),
  }));
}
