import type { PublicSalon, Salon } from "./types";

/**
 * Salons come from the database, but bookings, chats and the barber's calendar are still in the browser,
 * where the same people and services have other ids. This gives a database salon the browser's ids, matched
 * by name, so one booking shows up everywhere. The salon's own booking settings are only in the browser
 * too. Remove this when bookings move to the database (stage 4 in docs/supabase-plan.md).
 */
export function withBrowserIds(salon: PublicSalon, salons: Salon[]): PublicSalon {
  const local = salons.find((s) => s.id === salon.id);
  if (!local) return salon;
  const ids = new Map<string, string>();
  const services = salon.services.map((s) => {
    const twin = local.services.find((x) => x.name === s.name);
    if (!twin) return s;
    ids.set(s.id, twin.id);
    return { ...s, id: twin.id, instant: twin.instant ?? s.instant };
  });
  const staff = salon.staff.map((m) => ({
    ...m,
    id: local.staff.find((x) => x.name === m.name)?.id ?? m.id,
    serviceIds: m.serviceIds.map((id) => ids.get(id) ?? id),
  }));
  return { ...salon, services, staff, leadSlots: local.leadSlots };
}
