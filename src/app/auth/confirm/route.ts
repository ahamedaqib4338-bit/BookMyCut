import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/viewer";

/** Where the links in our emails land: confirming an address, or resetting a password. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get("next"));
  const code = params.get("code");
  const token_hash = params.get("token_hash");
  const supabase = await createClient();

  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (token_hash)
    ok = !(await supabase.auth.verifyOtp({ token_hash, type: (params.get("type") ?? "email") as EmailOtpType })).error;
  if (ok) redirect(next ?? "/login");

  // A code only works in the browser that asked for it. By then the email address itself is confirmed.
  if (next === "/reset-password") redirect("/forgot-password?notice=link");
  const login = new URLSearchParams({ notice: code ? "confirmed" : "expired" });
  if (next) login.set("next", next);
  redirect(`/login?${login}`);
}
