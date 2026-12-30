import type { Metadata } from "next";
import { EditSalon } from "@/components/admin/salon-builder";
import { requireRole } from "@/lib/auth";
import { salonKey } from "@/lib/salon-rules";
import { getAdminSalons } from "@/lib/salons";

export const metadata: Metadata = { title: "Edit salon" };

export default async function Page({ params }: PageProps<"/admin/salons/[id]/edit">) {
  await requireRole("admin");
  const { id } = await params;
  const salons = await getAdminSalons();
  return <EditSalon salon={salons.find((s) => s.id === id)} all={salons.map(salonKey)} />;
}
