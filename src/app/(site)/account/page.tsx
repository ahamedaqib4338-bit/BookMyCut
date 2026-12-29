import type { Metadata } from "next";
import { CustomerDashboard } from "@/components/customer-dashboard";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = { title: "My bookings" };

export default async function Page() {
  return <CustomerDashboard viewer={await requireRole("customer")} />;
}
