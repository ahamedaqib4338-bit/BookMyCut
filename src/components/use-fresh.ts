"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const EVERY = 30_000;

/** Reloads the page's data now and then, and on coming back to the tab, so other people's bookings show up. */
export function useFresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => document.visibilityState === "visible" && router.refresh();
    const timer = setInterval(refresh, EVERY);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
}
