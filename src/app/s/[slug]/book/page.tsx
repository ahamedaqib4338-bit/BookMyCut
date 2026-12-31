import { notFound } from "next/navigation";
import { BookingFlow } from "@/components/booking/booking-flow";
import { getSalon } from "@/lib/salons";

export default async function Page({ params, searchParams }: PageProps<"/s/[slug]/book">) {
  const { slug } = await params;
  const { service } = await searchParams;
  const salon = await getSalon(slug);
  if (salon?.status !== "approved") notFound();
  return <BookingFlow salon={salon} initialService={typeof service === "string" ? service : ""} home={`/s/${slug}`} />;
}
