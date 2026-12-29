import type { Metadata } from "next";
import { OwnerLogins, type OwnerRow } from "@/components/admin/owner-logins";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Owner logins" };

async function loadRows(): Promise<OwnerRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("salons")
    .select("id, name, status, salon_private(owner_name, owner_email), salon_members(created_at), invitations(expires_at)")
    .order("name");
  if (error) throw new Error(`Could not load owner logins: ${error.message}`);
  const now = Date.now();
  return data.map((s) => ({
    id: s.id,
    salon: s.name,
    owner: s.salon_private?.owner_name ?? "",
    email: s.salon_private?.owner_email ?? "",
    live: s.status === "approved",
    joined: s.salon_members.length > 0,
    invitedUntil: s.invitations?.expires_at ?? null,
    expired: !!s.invitations && Date.parse(s.invitations.expires_at) < now,
  }));
}

export default async function Page() {
  await requireRole("admin");
  return <OwnerLogins rows={await loadRows()} />;
}
