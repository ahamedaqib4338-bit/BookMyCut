"use client";

import { CalendarDays, Inbox, LayoutDashboard, Store, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useDb } from "@/lib/store";
import { DashboardShell, RequireRole } from "../dashboard-shell";

export function AdminShell({ children }: { children: ReactNode }) {
  const waiting = useDb().enquiries.filter((e) => e.status === "new").length;
  return (
    <RequireRole role="admin">
      <DashboardShell
        nav={[
          { href: "/admin", label: "Overview", icon: LayoutDashboard },
          { href: "/admin/salons", label: "Salons", icon: Store },
          { href: "/admin/enquiries", label: "Enquiries", icon: Inbox, badge: waiting },
          { href: "/admin/bookings", label: "Bookings", icon: CalendarDays },
          { href: "/admin/customers", label: "Customers", icon: Users },
        ]}
        header={<p className="text-sm text-muted">Platform administration</p>}
      >
        {children}
      </DashboardShell>
    </RequireRole>
  );
}
