import type { Metadata } from "next";
import { RegisterSalonForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "List your salon" };

export default function Page() {
  return <RegisterSalonForm />;
}
