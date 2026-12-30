import type { Metadata } from "next";
import { AdminSalons } from "@/components/admin/salons";
import { requireRole } from "@/lib/auth";
import { getAdminSalons } from "@/lib/salons";

export const metadata: Metadata = { title: "Salons" };

export default async function Page() {
  await requireRole("admin");
  return <AdminSalons salons={await getAdminSalons()} />;
}
