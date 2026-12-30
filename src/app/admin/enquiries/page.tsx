import type { Metadata } from "next";
import { AdminEnquiries } from "@/components/admin/enquiries";
import { requireRole } from "@/lib/auth";
import { getEnquiries } from "@/lib/enquiries";

export const metadata: Metadata = { title: "Enquiries" };

export default async function Page() {
  await requireRole("admin");
  return <AdminEnquiries enquiries={await getEnquiries()} />;
}
