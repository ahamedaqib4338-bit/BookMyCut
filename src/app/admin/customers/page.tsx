import type { Metadata } from "next";
import { AdminCustomers } from "@/components/admin/customers";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Customer } from "@/lib/types";

export const metadata: Metadata = { title: "Customers" };

const LIMIT = 1000; // the most Supabase returns in one request

/** Every login has a profile, so administrators and salon owners are left out. */
async function loadCustomers(): Promise<{ customers: Customer[]; capped: boolean }> {
  const supabase = await createClient();
  const [profiles, admins, owners] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name, email, phone, city, status, created_at")
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    supabase.from("admins").select("user_id"),
    supabase.from("salon_members").select("user_id"),
  ]);
  const error = profiles.error ?? admins.error ?? owners.error;
  if (error) throw new Error(`Could not load customers: ${error.message}`);
  const team = new Set([...admins.data!, ...owners.data!].map((m) => m.user_id));
  return {
    customers: profiles.data!
      .filter((p) => !team.has(p.id))
      .map(({ created_at, ...p }) => ({ ...p, joinedOn: created_at.slice(0, 10) })),
    capped: profiles.data!.length === LIMIT,
  };
}

export default async function Page() {
  await requireRole("admin");
  return <AdminCustomers {...await loadCustomers()} />;
}
