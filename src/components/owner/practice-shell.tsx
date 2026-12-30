"use client";

import { CalendarDays, MessageCircle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useReady } from "@/lib/store";
import { Logo } from "../logo";
import { PageSkeleton } from "../ui";
import { Practice, useOwnerSalon } from "./owner-shell";

/** The barber's screens for a sample salon, so anyone can try them without an account. */
export const PracticeShell = ({ children }: { children: ReactNode }) => (
  <Practice value="sandali">{useReady() ? <Shell>{children}</Shell> : <PageSkeleton />}</Practice>
);

function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { salon, inquiries } = useOwnerSalon();
  const unread = inquiries.filter((q) => q.unreadBySalon).length;
  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="mx-auto max-w-2xl px-5 pt-4">
          <div className="flex items-center justify-between gap-3">
            <Logo />
            <span className="rounded-full bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-900">Practice</span>
          </div>
          <p className="mt-1 text-sm text-muted">{salon.name}. Try anything, nothing here is real.</p>
          <nav aria-label="Barber" className="grid grid-cols-2 gap-2 py-3">
            {[
              { href: "/barber", label: "Calendar", icon: CalendarDays, on: path === "/barber", badge: 0 },
              { href: "/barber/messages", label: "Messages", icon: MessageCircle, on: path !== "/barber", badge: unread },
            ].map(({ href, label, icon: Icon, on, badge }) => (
              <Link
                key={href}
                href={href}
                aria-current={on ? "page" : undefined}
                className="flex min-h-12 items-center justify-center gap-2.5 rounded-xl text-muted hover:bg-sand aria-[current=page]:bg-blush aria-[current=page]:font-medium aria-[current=page]:text-rose"
              >
                <Icon className="size-5" /> {label}
                {badge > 0 && <span className="rounded-full bg-rose px-2 py-0.5 text-xs text-white">{badge}</span>}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-20 pt-5">{children}</main>
    </>
  );
}
