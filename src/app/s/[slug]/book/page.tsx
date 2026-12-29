import { BookingFlow } from "@/components/booking/booking-flow";

export default async function Page({ params, searchParams }: PageProps<"/s/[slug]/book">) {
  const { slug } = await params;
  const { service } = await searchParams;
  return <BookingFlow salonId={slug} initialService={typeof service === "string" ? service : ""} home={`/s/${slug}`} />;
}
