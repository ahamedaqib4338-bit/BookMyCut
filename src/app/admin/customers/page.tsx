import type { Metadata } from "next";
import { AdminCustomers } from "@/components/admin/customers";
import { requireRole } from "@/lib/auth";
import { getCustomers } from "@/lib/customers";

export const metadata: Metadata = { title: "Customers" };

export default async function Page() {
  await requireRole("admin");
  return <AdminCustomers {...await getCustomers()} />;
}
