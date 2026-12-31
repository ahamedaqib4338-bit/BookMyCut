import { notFound } from "next/navigation";
import { SalonSite } from "@/components/salon-site";
import { getSalon } from "@/lib/salons";

export default async function Page({ params }: PageProps<"/s/[slug]">) {
  const salon = await getSalon((await params).slug);
  if (!salon) notFound();
  return <SalonSite salon={salon} />;
}
