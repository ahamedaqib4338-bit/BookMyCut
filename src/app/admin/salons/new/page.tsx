import type { Metadata } from "next";
import { NewSalon } from "@/components/admin/salon-builder";

export const metadata: Metadata = { title: "Create a salon website" };

export default async function Page({ searchParams }: PageProps<"/admin/salons/new">) {
  const { enquiry } = await searchParams;
  return <NewSalon enquiryId={typeof enquiry === "string" ? enquiry : ""} />;
}
