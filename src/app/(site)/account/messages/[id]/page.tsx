import type { Metadata } from "next";
import { CustomerChat } from "@/components/customer-dashboard";
import { requireRole } from "@/lib/auth";
import { getBookings, getInquiries, getMessages } from "@/lib/diary";

export const metadata: Metadata = { title: "Messages" };

export default async function Page({ params }: PageProps<"/account/messages/[id]">) {
  const viewer = await requireRole("customer");
  const { id } = await params;
  const [inquiries, bookings, messages] = await Promise.all([
    getInquiries({ customer: viewer.id }),
    getBookings({ customer: viewer.id }),
    getMessages(id),
  ]);
  const inquiry = inquiries.find((q) => q.id === id);
  return <CustomerChat viewer={viewer} inquiry={inquiry && { ...inquiry, messages }} bookings={bookings} />;
}
