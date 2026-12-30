import type { Metadata } from "next";
import { CustomerChat } from "@/components/customer-dashboard";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = { title: "Messages" };

export default async function Page({ params }: PageProps<"/account/messages/[id]">) {
  return <CustomerChat viewer={await requireRole("customer")} id={(await params).id} />;
}
