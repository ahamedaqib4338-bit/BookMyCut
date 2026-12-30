import type { Metadata } from "next";
import { OwnerMessages } from "@/components/owner/messages";

export const metadata: Metadata = { title: "Messages" };

export default function Page() {
  return <OwnerMessages />;
}
