import type { Metadata } from "next";
import { CustomerDashboard } from "@/components/customer-dashboard";
import { requireRole } from "@/lib/auth";
import { getLiveSalons } from "@/lib/salons";

export const metadata: Metadata = { title: "My bookings" };

export default async function Page() {
  const viewer = await requireRole("customer");
  return <CustomerDashboard viewer={viewer} salons={await getLiveSalons()} />;
}
