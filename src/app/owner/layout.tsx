import { OwnerShell } from "@/components/owner/owner-shell";
import { requireRole } from "@/lib/auth";
import { getOwnerSalons } from "@/lib/salons";

export default async function Layout({ children }: LayoutProps<"/owner">) {
  const viewer = await requireRole("owner");
  const salons = await getOwnerSalons(viewer.salons.map((s) => s.slug));
  return (
    <OwnerShell viewer={viewer} salons={salons}>
      {children}
    </OwnerShell>
  );
}
