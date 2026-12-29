import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { getViewer } from "@/lib/auth";
import { HOME, safeNext, withNext } from "@/lib/viewer";

export const metadata: Metadata = { title: "Login" };

export default async function Page({ searchParams }: PageProps<"/login">) {
  const { next: wanted, notice } = await searchParams;
  const next = safeNext(wanted);
  const viewer = await getViewer();
  if (viewer) redirect(viewer.needsCode ? withNext("/login/code", next) : (next ?? HOME[viewer.role]));
  return <LoginForm next={next} notice={typeof notice === "string" ? notice : undefined} />;
}
