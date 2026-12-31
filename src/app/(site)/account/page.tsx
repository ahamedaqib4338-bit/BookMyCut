import type { Metadata } from "next";
import { CustomerDashboard } from "@/components/customer-dashboard";
import { requireRole } from "@/lib/auth";
import { getBookings, getInquiries } from "@/lib/diary";
import { getLiveSalons } from "@/lib/salons";

export const metadata: Metadata = { title: "My bookings" };

export default async function Page({ searchParams }: PageProps<"/account">) {
  const { view } = await searchParams;
  const viewer = await requireRole("customer");
  const [bookings, inquiries] = await Promise.all([
    getBookings({ customer: viewer.id }),
    getInquiries({ customer: viewer.id }),
  ]);
  const salons = await getLiveSalons([...new Set(bookings.map((b) => b.salonId))]);
  return (
    <CustomerDashboard
      viewer={viewer}
      bookings={bookings}
      inquiries={inquiries}
      salons={salons}
      messages={view === "messages"}
    />
  );
}
