"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { useState } from "react";
import { useCurrentCustomer, useDb } from "@/lib/store";
import { HOME } from "@/lib/viewer";
import { Logo } from "./logo";
import { signOut } from "./session-sync";
import { Avatar, Button, ButtonLink } from "./ui";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/salons", label: "Explore Salons" },
  { href: "/#categories", label: "Categories" },
  { href: "/about", label: "About" },
];

export function SiteHeader() {
  const path = usePathname();
  const { session, salons, inquiries } = useDb();
  const customer = useCurrentCustomer();
  const unread = inquiries.filter((q) => q.customerId === customer?.id && q.unreadByCustomer).length;
  // Tied to the path, so any navigation closes the menu.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const close = () => setOpenOn(null);

  const name =
    session?.role === "owner"
      ? (salons.find((s) => s.id === session.salonId)?.name ?? "Salon")
      : session?.role === "admin"
        ? "Admin"
        : customer?.name;

  const account = session ? (
    <>
      <Link
        href={HOME[session.role]}
        onClick={close}
        className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-4 text-sm font-medium hover:bg-sand"
      >
        <Avatar name={name ?? "?"} className="size-9 text-xs" />
        <span className="max-w-32 truncate">{session.role === "customer" ? "My bookings" : "Dashboard"}</span>
        {unread > 0 && (
          <span className="rounded-full bg-rose px-2 py-0.5 text-xs text-white" aria-label={`${unread} new messages`}>
            {unread}
          </span>
        )}
      </Link>
      <Button variant="ghost" size="sm" onClick={() => signOut()}>
        <LogOut className="size-4" /> Log out
      </Button>
    </>
  ) : (
    <>
      <ButtonLink href="/login" variant="ghost" size="sm" onClick={close}>
        Login
      </ButtonLink>
      <ButtonLink href="/signup" variant="secondary" size="sm" onClick={close}>
        Sign Up
      </ButtonLink>
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-ivory/90 backdrop-blur-md">
      <div className="wrap flex h-18 items-center justify-between gap-6">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-7 lg:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={path === l.href ? "page" : undefined}
              className="border-b border-transparent py-1 text-sm text-muted transition-colors hover:text-ink aria-[current=page]:border-rose aria-[current=page]:text-ink"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-1.5 lg:flex">
          {account}
          <ButtonLink href="/salons" size="sm" className="ml-1.5">
            Find a Salon
          </ButtonLink>
        </div>
        <button
          type="button"
          className="-mr-2 rounded-full p-2.5 hover:bg-sand lg:hidden"
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpenOn(open ? null : path)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <div className="wrap animate-rise border-t border-line pb-6 pt-3 lg:hidden">
          <nav aria-label="Mobile" className="flex flex-col">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} onClick={close} className="border-b border-line/60 py-3.5">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex flex-wrap items-center gap-2">{account}</div>
          <ButtonLink href="/salons" className="mt-4 w-full" onClick={close}>
            Find a Salon
          </ButtonLink>
        </div>
      )}
    </header>
  );
}
