import type { Metadata } from "next";
import { EditSalon } from "@/components/admin/salon-builder";

export const metadata: Metadata = { title: "Edit salon" };

export default async function Page({ params }: PageProps<"/admin/salons/[id]/edit">) {
  return <EditSalon id={(await params).id} />;
}
