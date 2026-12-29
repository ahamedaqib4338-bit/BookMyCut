"use client";

import { useRouter } from "next/navigation";
import { Check, RotateCcw, Scissors, ShieldCheck, Sparkles, User, UserX, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { HOME, switchRole } from "@/lib/actions";
import { resetDb, useDb, useReady } from "@/lib/store";
import type { Role } from "@/lib/types";
import { toast } from "./toast";
import { ConfirmDialog } from "./ui";

const ROLES: { role: Role | null; label: string; detail: string; icon: LucideIcon }[] = [
  { role: null, label: "Guest", detail: "Browsing, not signed in", icon: UserX },
  { role: "customer", label: "Customer", detail: "Nethmi Perera", icon: User },
  { role: "owner", label: "Salon owner", detail: "Sandali Hair & Beauty", icon: Scissors },
  { role: "admin", label: "Administrator", detail: "Platform team", icon: ShieldCheck },
];

/** Floating control for presenters. Remove from the root layout to ship without it. */
export function DemoSwitcher() {
  const router = useRouter();
  const ready = useReady();
  const { session } = useDb();
  const [open, setOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!ready) return null;
  const current = ROLES.find((r) => r.role === (session?.role ?? null))!;

  return (
    <div ref={ref} className="fixed bottom-4 right-4 z-40 print:hidden">
      {open && (
        <div className="animate-rise absolute bottom-14 right-0 w-72 rounded-2xl border border-line bg-white p-2 shadow-lift">
          <p className="px-3 pb-1 pt-2 text-xs text-muted">View the demo as</p>
          {ROLES.map(({ role, label, detail, icon: Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => {
                switchRole(role);
                setOpen(false);
                router.push(role ? HOME[role] : "/");
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-sand"
            >
              <Icon className="size-4 text-rose" />
              <span className="flex-1">
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-xs text-muted">{detail}</span>
              </span>
              {current.role === role && <Check className="size-4" />}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setResetting(true);
            }}
            className="mt-1 flex w-full items-center gap-3 border-t border-line px-3 pb-2 pt-3 text-left text-sm text-muted hover:text-ink"
          >
            <RotateCcw className="size-4" /> Reset demo data
          </button>
        </div>
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex h-11 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-white shadow-lift ring-1 ring-white/20 transition-colors hover:bg-rose"
      >
        <Sparkles className="size-4 text-petal" /> Demo: {current.label}
      </button>
      {resetting && (
        <ConfirmDialog
          title="Reset demo data?"
          action="Reset everything"
          keep="Keep changes"
          onClose={() => setResetting(false)}
          onConfirm={() => {
            resetDb();
            router.push("/");
            toast("Demo data restored, with appointments dated from today");
          }}
        >
          This removes every booking, salon and edit made in this browser and restores the original sample data.
        </ConfirmDialog>
      )}
    </div>
  );
}
