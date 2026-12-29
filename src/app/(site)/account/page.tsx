import type { Metadata } from "next";
import { CustomerDashboard } from "@/components/customer-dashboard";

export const metadata: Metadata = { title: "My bookings" };

export default function Page() {
  return <CustomerDashboard />;
}
