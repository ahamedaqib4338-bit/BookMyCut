import { SalonSite } from "@/components/salon-site";

export default async function Page({ params }: PageProps<"/s/[slug]">) {
  return <SalonSite slug={(await params).slug} />;
}
