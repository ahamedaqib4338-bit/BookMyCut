import type { Metadata } from "next";
import { OwnerStaff } from "@/components/owner/staff";

export const metadata: Metadata = { title: "Staff" };

export default function Page() {
  return <OwnerStaff />;
}
