import type { Metadata } from "next";
import { AdminBookings } from "@/components/admin/bookings";
import { requireRole } from "@/lib/auth";
import { getBookings } from "@/lib/diary";

export const metadata: Metadata = { title: "Bookings" };

export default async function Page() {
  await requireRole("admin");
  return <AdminBookings bookings={await getBookings()} />;
}
