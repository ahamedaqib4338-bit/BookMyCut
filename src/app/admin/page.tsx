import type { Metadata } from "next";
import { AdminOverview } from "@/components/admin/overview";
import { requireRole } from "@/lib/auth";
import { getEnquiries } from "@/lib/enquiries";
import { getAdminSalons } from "@/lib/salons";

export const metadata: Metadata = { title: "Admin" };

export default async function Page() {
  await requireRole("admin");
  const [salons, enquiries] = await Promise.all([getAdminSalons(), getEnquiries()]);
  return <AdminOverview salons={salons} enquiries={enquiries} />;
}
