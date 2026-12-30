"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import { signOut } from "./session-sync";
import { Button } from "./ui";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export function DashboardShell({ nav, header, children }: { nav: NavItem[]; header: ReactNode; children: ReactNode }) {
  const path = usePathname();
  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <aside className="border-b border-line bg-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-68 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 pt-5 lg:block lg:px-6 lg:pt-7">
          <Logo />
          <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => signOut()}>
            <LogOut className="size-4" /> Log out
          </Button>
        </div>
        <div className="px-5 pt-2 lg:px-6 lg:pt-7">{header}</div>
        <nav aria-label="Dashboard" className="flex gap-1 overflow-x-auto px-4 py-2 lg:flex-col lg:py-6">
          {nav.map(({ href, label, icon: Icon, badge }) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
              className="flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-3.5 text-sm text-muted transition-colors hover:bg-sand hover:text-ink aria-[current=page]:bg-blush aria-[current=page]:font-medium aria-[current=page]:text-rose"
            >
              <Icon className="size-4.5" />
              <span className="flex-1">{label}</span>
              {!!badge && (
                <span className="rounded-full bg-rose px-2 py-0.5 text-xs font-medium tabular-nums text-white">
                  {badge}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="mt-auto hidden p-4 lg:block">
          <Button variant="ghost" size="sm" onClick={() => signOut()}>
            <LogOut className="size-4" /> Log out
          </Button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-5 pb-28 pt-5 sm:px-8 sm:pt-8 lg:px-12 lg:pt-12">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}

export const PageTitle = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 className="font-display text-3xl sm:text-4xl">{title}</h1>
      {children && <p className="mt-1.5 text-muted">{children}</p>}
    </div>
    {action}
  </div>
);

/** Headline figures in one strip rather than a grid of identical cards. */
export const Stats = ({ items }: { items: { label: string; value: string | number; note?: string }[] }) => (
  <dl className="card flex flex-wrap overflow-hidden shadow-card">
    {items.map((s) => (
      <div key={s.label} className="-mb-px -mr-px flex-1 basis-40 border-b border-r border-line p-5 sm:p-6">
        <dt className="text-sm text-muted">{s.label}</dt>
        <dd className="mt-2 whitespace-nowrap font-display text-3xl tabular-nums">{s.value}</dd>
        {s.note && <dd className="mt-1 text-xs text-muted">{s.note}</dd>}
      </div>
    ))}
  </dl>
);
