import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default async function Page({ searchParams }: PageProps<"/forgot-password">) {
  return <ForgotPasswordForm badLink={(await searchParams).notice === "link"} />;
}
