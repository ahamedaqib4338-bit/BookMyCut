import type { Metadata } from "next";
import { CustomerDashboard } from "@/components/customer-dashboard";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = { title: "My bookings" };

export default async function Page({ searchParams }: PageProps<"/account">) {
  const { view } = await searchParams;
  return <CustomerDashboard viewer={await requireRole("customer")} messages={view === "messages"} />;
}
