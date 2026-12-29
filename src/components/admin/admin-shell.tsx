"use client";

import { CalendarDays, LayoutDashboard, Store, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useDb } from "@/lib/store";
import { DashboardShell, RequireRole } from "../dashboard-shell";

export function AdminShell({ children }: { children: ReactNode }) {
  const pending = useDb().salons.filter((s) => s.status === "pending").length;
  return (
    <RequireRole role="admin">
      <DashboardShell
        nav={[
          { href: "/admin", label: "Overview", icon: LayoutDashboard },
          { href: "/admin/salons", label: "Salons", icon: Store, badge: pending },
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
