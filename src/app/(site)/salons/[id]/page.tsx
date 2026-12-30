import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SalonProfile } from "@/components/salon-profile";
import { getSalon } from "@/lib/salons";

export async function generateMetadata({ params }: PageProps<"/salons/[id]">): Promise<Metadata> {
  const salon = await getSalon((await params).id);
  return salon ? { title: salon.name, description: salon.tagline } : { title: "Salon" };
}

export default async function SalonPage({ params }: PageProps<"/salons/[id]">) {
  const salon = await getSalon((await params).id);
  if (!salon) notFound();
  return <SalonProfile salon={salon} />;
}
