import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Gender, Role } from "./types";
import { HOME, safeNext, withNext, type Viewer } from "./viewer";

/** Reads and verifies the login. Roles come from the database, never from anything the user can edit. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;
  const { sub, aal } = data.claims;
  const [profile, admin, members, unread] = await Promise.all([
    supabase.from("profiles").select("email, name, phone, city, gender, status, created_at").eq("id", sub).maybeSingle(),
    supabase.from("admins").select("user_id").eq("user_id", sub).maybeSingle(),
    supabase.from("salon_members").select("salons(slug, name)").eq("user_id", sub),
    supabase
      .from("inquiries")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", sub)
      .eq("unread_by_customer", true),
  ]);
  const error = profile.error ?? admin.error ?? members.error ?? unread.error;
  if (error) throw new Error(`Could not load the account: ${error.message}`);
  if (!profile.data) return null;

  const { email, name, phone, city, gender, status, created_at } = profile.data;
  const salons = members.data!.flatMap((m) => m.salons ?? []);
  return {
    id: sub,
    email,
    name,
    phone,
    city,
    gender: (gender as Gender | null) ?? undefined,
    joinedOn: created_at.slice(0, 10),
    suspended: status === "suspended",
    unread: unread.count ?? 0,
    role: admin.data ? "admin" : salons.length ? "owner" : "customer",
    needsCode: !!admin.data && aal !== "aal2",
    salons,
  };
});

/** Guards a dashboard. Anyone else is sent to the right place. */
export async function requireRole(role: Role): Promise<Viewer> {
  const viewer = await getViewer();
  const here = safeNext((await headers()).get("x-path")) ?? HOME[role];
  if (!viewer) redirect(withNext("/login", here));
  if (viewer.needsCode) redirect(withNext("/login/code", here));
  if (viewer.role !== role) redirect(HOME[viewer.role]);
  return viewer;
}
