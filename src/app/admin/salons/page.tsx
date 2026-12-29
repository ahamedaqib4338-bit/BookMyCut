import type { Metadata } from "next";
import { AdminSalons } from "@/components/admin/salons";

export const metadata: Metadata = { title: "Salons" };

export default function Page() {
  return <AdminSalons />;
}
