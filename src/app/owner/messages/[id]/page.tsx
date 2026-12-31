import type { Metadata } from "next";
import { OwnerChat } from "@/components/owner/messages";
import { requireRole } from "@/lib/auth";
import { getMessages } from "@/lib/diary";

export const metadata: Metadata = { title: "Messages" };

export default async function Page({ params }: PageProps<"/owner/messages/[id]">) {
  await requireRole("owner");
  const { id } = await params;
  return <OwnerChat id={id} messages={await getMessages(id)} />;
}
