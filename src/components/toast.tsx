"use client";

import { CheckCircle2, CircleAlert } from "lucide-react";
import { useSyncExternalStore } from "react";

type Action = { label: string; run: () => void };
type Toast = { id: number; text: string; tone: "ok" | "error"; action?: Action };
const EMPTY: Toast[] = [];
let toasts = EMPTY;
let next = 0;
const listeners = new Set<() => void>();
const emit = (list: Toast[]) => {
  toasts = list;
  listeners.forEach((l) => l());
};

export function toast(text: string, tone: Toast["tone"] = "ok", action?: Action) {
  const id = next++;
  emit([...toasts.slice(-2), { id, text, tone, action }]);
  setTimeout(() => dismiss(id), action ? 8000 : 4000);
}

const dismiss = (id: number) => emit(toasts.filter((t) => t.id !== id));

export function Toaster() {
  const items = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => toasts,
    () => EMPTY,
  );
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-20 z-50 flex flex-col items-center gap-2">
      {items.map((t) => (
        <div
          key={t.id}
          className="animate-rise flex max-w-md items-center gap-2.5 rounded-full bg-ink px-5 py-3 text-sm text-white shadow-lift"
        >
          {t.tone === "ok" ? (
            <CheckCircle2 className="size-4 shrink-0 text-emerald-300" />
          ) : (
            <CircleAlert className="size-4 shrink-0 text-petal" />
          )}
          {t.text}
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.action!.run();
                dismiss(t.id);
              }}
              className="pointer-events-auto -my-2 -mr-3 min-h-11 rounded-full px-3 font-semibold text-petal underline underline-offset-4"
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
