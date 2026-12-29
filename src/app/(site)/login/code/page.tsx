import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CodeForm } from "@/components/auth-forms";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { safeNext, withNext } from "@/lib/viewer";

export const metadata: Metadata = { title: "Admin code" };

export default async function Page({ searchParams }: PageProps<"/login/code">) {
  const next = safeNext((await searchParams).next);
  const viewer = await getViewer();
  if (!viewer?.needsCode) redirect(withNext("/login", next));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error; // never offer to connect a new app just because the check failed
  return <CodeForm factorId={data.totp[0]?.id ?? null} next={next} />;
}
