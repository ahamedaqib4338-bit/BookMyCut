import type { Metadata } from "next";
import { SalonSiteFrame } from "@/components/salon-site";
import { SALONS } from "@/data/salons";

export async function generateMetadata({ params }: LayoutProps<"/s/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  // Salons made in the demo live in the browser, so the server derives a title from the address.
  const name =
    SALONS.find((s) => s.id === slug)?.name ?? slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return { title: { absolute: `${name} | Book online` }, description: `Services, prices and online booking for ${name}.` };
}

export default async function SalonSiteLayout({ children, params }: LayoutProps<"/s/[slug]">) {
  return <SalonSiteFrame slug={(await params).slug}>{children}</SalonSiteFrame>;
}
