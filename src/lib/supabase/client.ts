import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./types";

/** For Client Components. */
export const createClient = () =>
  createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );

/** What to tell the user. Messages written by our own database functions are meant to be read; others aren't. */
export const problem = (e: { code?: string; message: string }) =>
  e.code === "P0001" || e.code === "42501" ? e.message : "Something went wrong. Check your connection and try again.";
