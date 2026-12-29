"use client";

import { useSyncExternalStore } from "react";
import type { Database } from "./types";
import { createSeed, DB_VERSION, STATIC_DB } from "@/data/seed";

/**
 * localStorage-backed store. Components read with `useDb()` and write only through
 * `lib/actions.ts`, so swapping in an HTTP API later means replacing these two files.
 */
const KEY = "salonconnect-demo";
const listeners = new Set<() => void>();
let state: Database | null = null;

function read(): Database | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null") as Database | null;
    return parsed?.version === DB_VERSION ? parsed : null;
  } catch {
    return null;
  }
}

function persist(db: Database) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    // Storage blocked or full: the demo still works until the tab is refreshed.
  }
}

export function getDb(): Database {
  if (!state) {
    state = read();
    if (!state) {
      state = createSeed();
      persist(state);
    }
  }
  return state;
}

export function setDb(update: (db: Database) => Database) {
  state = update(getDb());
  persist(state);
  listeners.forEach((l) => l());
}

export function resetDb() {
  setDb((db) => ({ ...createSeed(), session: db.session?.role === "admin" ? db.session : null }));
}

// Keep other tabs in step, e.g. customer in one window and salon owner in another.
function onStorage(e: StorageEvent) {
  if (e.key !== KEY && e.key !== null) return;
  state = read() ?? state;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}

export const useDb = () => useSyncExternalStore(subscribe, getDb, () => STATIC_DB);

const noop = () => () => {};
/** False on the server and during hydration, true once browser data is available. */
export const useReady = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

export function useCurrentCustomer() {
  const { session, customers } = useDb();
  return session?.role === "customer" ? customers.find((c) => c.id === session.customerId) : undefined;
}
