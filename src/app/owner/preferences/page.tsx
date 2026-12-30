import type { Metadata } from "next";
import { OwnerPreferences } from "@/components/owner/preferences";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <OwnerPreferences />;
}
