"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { problem } from "@/lib/supabase/client";
import { toast } from "./toast";

/** Sends one change to the database, then reloads what the page shows. `save` gives back an error to show, or "". */
export function useSave() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const save = async (request: PromiseLike<{ error: { code?: string; message: string } | null }>, done: string) => {
    setBusy(true);
    const { error } = await request;
    setBusy(false);
    if (error) return problem(error);
    router.refresh();
    toast(done);
    return "";
  };
  return { busy, save };
}
