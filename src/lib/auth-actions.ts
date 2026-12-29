"use server";

import { createClient } from "./supabase/server";

export async function endSession() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  return !error;
}
