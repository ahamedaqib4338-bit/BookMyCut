import type { Metadata } from "next";
import { SalonSiteFrame } from "@/components/salon-site";
import { getSalon } from "@/lib/salons";

export async function generateMetadata({ params }: LayoutProps<"/s/[slug]">): Promise<Metadata> {
  const salon = await getSalon((await params).slug);
  if (!salon) return { title: "Salon not available" };
  return {
    title: { absolute: `${salon.name} | Book online` },
    description: `Services, prices and online booking for ${salon.name}.`,
  };
}

export default async function SalonSiteLayout({ children, params }: LayoutProps<"/s/[slug]">) {
  const salon = await getSalon((await params).slug);
  // The page inside shows that the salon isn't available.
  if (!salon) return <main className="flex-1">{children}</main>;
  return <SalonSiteFrame salon={salon}>{children}</SalonSiteFrame>;
}
