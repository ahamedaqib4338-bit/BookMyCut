import type { Metadata } from "next";
import { AdminOverview } from "@/components/admin/overview";
import { requireRole } from "@/lib/auth";
import { getCustomers } from "@/lib/customers";
import { getBookings } from "@/lib/diary";
import { getEnquiries } from "@/lib/enquiries";
import { getAdminSalons } from "@/lib/salons";

export const metadata: Metadata = { title: "Admin" };

export default async function Page() {
  await requireRole("admin");
  const [salons, enquiries, bookings, { customers, capped }] = await Promise.all([
    getAdminSalons(),
    getEnquiries(),
    getBookings(),
    getCustomers(),
  ]);
  return (
    <AdminOverview
      salons={salons}
      enquiries={enquiries}
      bookings={bookings}
      customers={`${customers.length}${capped ? "+" : ""}`}
    />
  );
}
