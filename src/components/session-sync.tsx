"use client";

import { useEffect, type ReactNode } from "react";
import { applyViewer } from "@/lib/actions";
import { endSession } from "@/lib/auth-actions";
import { getDb, useDb, useReady } from "@/lib/store";
import type { Viewer } from "@/lib/viewer";
import { toast } from "./toast";
import { PageSkeleton } from "./ui";

/*
 * The login is real, but salons and bookings still live in the browser. These copy the real account
 * into that store so every screen agrees on who is signed in. They go once the screens read from
 * the database (stages 3 and 4 in docs/supabase-plan.md).
 */

export function SessionSync() {
  useEffect(() => {
    const check = async (returning: boolean) => {
      try {
        const res = await fetch("/auth/me");
        if (!res.ok) return;
        const viewer = (await res.json()) as Viewer | null;
        const was = getDb().session;
        applyViewer(viewer);
        // Logged out in another tab: reload so a dashboard doesn't stay open.
        if (returning && was && !viewer) window.location.reload();
      } catch {
        // Offline. Keep showing what we have; the server still checks every protected page.
      }
    };
    const onVisible = () => document.visibilityState === "visible" && getDb().session && check(true);
    check(false);
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  return null;
}

/** Wraps a dashboard the server has already guarded, and waits for the browser store to match. */
export function WithViewer({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  const ready = useReady();
  const { session } = useDb();
  useEffect(() => applyViewer(viewer), [viewer]);
  const matches =
    session?.role === "customer"
      ? session.customerId === viewer.id
      : session?.role === "owner"
        ? viewer.salons.some((s) => s.slug === session.salonId)
        : session?.role === viewer.role;
  return ready && matches ? children : <PageSkeleton />;
}

export async function signOut(to = "/") {
  const ok = await endSession().catch(() => false);
  if (!ok) return toast("Couldn't log out. Check your connection and try again.", "error");
  applyViewer(null);
  window.location.assign(to);
}
