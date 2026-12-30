import type { Metadata } from "next";
import { NewSalon } from "@/components/admin/salon-builder";
import { requireRole } from "@/lib/auth";
import { salonKey } from "@/lib/salon-rules";
import { getAdminSalons } from "@/lib/salons";

export const metadata: Metadata = { title: "Create a salon website" };

export default async function Page({ searchParams }: PageProps<"/admin/salons/new">) {
  await requireRole("admin");
  const { enquiry } = await searchParams;
  return (
    <NewSalon enquiryId={typeof enquiry === "string" ? enquiry : ""} all={(await getAdminSalons()).map(salonKey)} />
  );
}
