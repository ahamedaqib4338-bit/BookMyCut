import type { Metadata } from "next";
import { OwnerChat } from "@/components/owner/messages";

export const metadata: Metadata = { title: "Messages" };

export default async function Page({ params }: PageProps<"/owner/messages/[id]">) {
  return <OwnerChat id={(await params).id} />;
}
