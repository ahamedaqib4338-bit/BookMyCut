import type { Metadata } from "next";
import { AdminOverview } from "@/components/admin/overview";
import { requireRole } from "@/lib/auth";
import { getAdminSalons } from "@/lib/salons";

export const metadata: Metadata = { title: "Admin" };

export default async function Page() {
  await requireRole("admin");
  return <AdminOverview salons={await getAdminSalons()} />;
}
