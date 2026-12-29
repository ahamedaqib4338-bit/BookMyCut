import type { Metadata } from "next";
import { BookingFlow } from "@/components/booking/booking-flow";

export const metadata: Metadata = { title: "Book an appointment" };

export default async function BookPage({ params, searchParams }: PageProps<"/salons/[id]/book">) {
  const { service } = await searchParams;
  return <BookingFlow salonId={(await params).id} initialService={typeof service === "string" ? service : ""} />;
}
