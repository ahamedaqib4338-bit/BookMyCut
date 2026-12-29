import type { Metadata } from "next";
import { SalonProfile } from "@/components/salon-profile";
import { SALONS } from "@/data/salons";

export async function generateMetadata({ params }: PageProps<"/salons/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: SALONS.find((s) => s.id === id)?.name ?? "Salon" };
}

export default async function SalonPage({ params }: PageProps<"/salons/[id]">) {
  return <SalonProfile id={(await params).id} />;
}
