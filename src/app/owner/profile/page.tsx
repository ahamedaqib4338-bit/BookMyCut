import type { Metadata } from "next";
import { OwnerProfile } from "@/components/owner/profile";

export const metadata: Metadata = { title: "Salon profile" };

export default function Page() {
  return <OwnerProfile />;
}
