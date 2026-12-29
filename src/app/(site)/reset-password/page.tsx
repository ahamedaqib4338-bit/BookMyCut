import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/components/auth-forms";
import { getViewer } from "@/lib/auth";
import { withNext } from "@/lib/viewer";

export const metadata: Metadata = { title: "Choose a new password" };

/** The reset link logs the person in first, so an administrator still needs their code here. */
export default async function Page() {
  const viewer = await getViewer();
  if (!viewer) redirect("/forgot-password?notice=link");
  if (viewer.needsCode) redirect(withNext("/login/code", "/reset-password"));
  return <ResetPasswordForm email={viewer.email} />;
}
