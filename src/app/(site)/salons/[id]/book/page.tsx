import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookingFlow } from "@/components/booking/booking-flow";
import { getSalon } from "@/lib/salons";

export const metadata: Metadata = { title: "Book an appointment" };

export default async function BookPage({ params, searchParams }: PageProps<"/salons/[id]/book">) {
  const { service } = await searchParams;
  const salon = await getSalon((await params).id);
  if (salon?.status !== "approved") notFound();
  return <BookingFlow salon={salon} initialService={typeof service === "string" ? service : ""} />;
}
