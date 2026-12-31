"use client";

import { CalendarDays, Inbox, KeyRound, LayoutDashboard, Store, Users } from "lucide-react";
import type { ReactNode } from "react";
import type { Viewer } from "@/lib/viewer";
import { DashboardShell } from "../dashboard-shell";
import { WithViewer } from "../session-sync";

export function AdminShell({
  viewer,
  waiting,
  children,
}: {
  viewer: Viewer;
  /** New enquiries */
  waiting: number;
  children: ReactNode;
}) {
  return (
    <WithViewer viewer={viewer}>
      <DashboardShell
        nav={[
          { href: "/admin", label: "Overview", icon: LayoutDashboard },
          { href: "/admin/salons", label: "Salons", icon: Store },
          { href: "/admin/owners", label: "Owner logins", icon: KeyRound },
          { href: "/admin/enquiries", label: "Enquiries", icon: Inbox, badge: waiting },
          { href: "/admin/bookings", label: "Bookings", icon: CalendarDays },
          { href: "/admin/customers", label: "Customers", icon: Users },
        ]}
        header={<p className="text-sm text-muted">Platform administration</p>}
      >
        {children}
      </DashboardShell>
    </WithViewer>
  );
}
