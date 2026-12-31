import { OwnerShell } from "@/components/owner/owner-shell";
import { requireRole } from "@/lib/auth";
import { getBlocks, getBookings, getInquiries } from "@/lib/diary";
import { getOwnerSalons } from "@/lib/salons";

export default async function Layout({ children }: LayoutProps<"/owner">) {
  const viewer = await requireRole("owner");
  const salons = await getOwnerSalons(viewer.salons.map((s) => s.slug));
  const ids = salons.map((s) => s.dbId);
  const [bookings, blocks, inquiries] = await Promise.all([
    getBookings({ salons: ids }),
    getBlocks(salons),
    getInquiries({ salons: ids }),
  ]);
  return (
    <OwnerShell viewer={viewer} salons={salons} diary={{ bookings, blocks }} inquiries={inquiries}>
      {children}
    </OwnerShell>
  );
}
