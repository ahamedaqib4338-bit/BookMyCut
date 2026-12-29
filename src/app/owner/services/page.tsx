import type { Metadata } from "next";
import { OwnerServices } from "@/components/owner/services";

export const metadata: Metadata = { title: "Services" };

export default function Page() {
  return <OwnerServices />;
}
