import { OwnerShell } from "@/components/owner/owner-shell";
import { requireRole } from "@/lib/auth";
import { getBlocks, getBookings } from "@/lib/diary";
import { getOwnerSalons } from "@/lib/salons";

export default async function Layout({ children }: LayoutProps<"/owner">) {
  const viewer = await requireRole("owner");
  const salons = await getOwnerSalons(viewer.salons.map((s) => s.slug));
  const [bookings, blocks] = await Promise.all([
    getBookings({ salons: salons.map((s) => s.dbId) }),
    getBlocks(salons),
  ]);
  return (
    <OwnerShell viewer={viewer} salons={salons} diary={{ bookings, blocks }}>
      {children}
    </OwnerShell>
  );
}
