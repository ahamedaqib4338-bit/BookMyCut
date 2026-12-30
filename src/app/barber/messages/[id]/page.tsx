import { OwnerChat } from "@/components/owner/messages";

export default async function Page({ params }: PageProps<"/barber/messages/[id]">) {
  return <OwnerChat id={(await params).id} />;
}
