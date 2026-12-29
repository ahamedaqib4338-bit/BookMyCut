"use client";

import { CalendarDays, LayoutDashboard, Scissors, Settings2, Store, Users } from "lucide-react";
import type { ReactNode } from "react";
import { isUpcoming, viewAsSalon } from "@/lib/actions";
import { useDb } from "@/lib/store";
import { DashboardShell, RequireRole } from "../dashboard-shell";
import { inputClass, StatusBadge } from "../ui";

/** The signed-in owner's salon and its bookings. Only use inside OwnerShell. */
export function useOwnerSalon() {
  const { salons, bookings, session } = useDb();
  const id = session?.role === "owner" ? session.salonId : "";
  return {
    salon: salons.find((s) => s.id === id) ?? salons[0],
    bookings: bookings.filter((b) => b.salonId === id),
  };
}

export const OwnerShell = ({ children }: { children: ReactNode }) => (
  <RequireRole role="owner">
    <Shell>{children}</Shell>
  </RequireRole>
);

function Shell({ children }: { children: ReactNode }) {
  const { salons } = useDb();
  const { salon, bookings } = useOwnerSalon();
  const pending = bookings.filter((b) => b.status === "pending" && isUpcoming(b)).length;
  return (
    <DashboardShell
      nav={[
        { href: "/owner", label: "Overview", icon: LayoutDashboard },
        { href: "/owner/appointments", label: "Appointments", icon: CalendarDays, badge: pending },
        { href: "/owner/services", label: "Services", icon: Scissors },
        { href: "/owner/staff", label: "Staff", icon: Users },
        { href: "/owner/profile", label: "Salon profile", icon: Store },
        { href: "/owner/preferences", label: "Preferences", icon: Settings2 },
      ]}
      header={
        <>
          <label className="block text-xs text-muted">
            Managing (demo can switch salon)
            <select
              value={salon.id}
              onChange={(e) => viewAsSalon(e.target.value)}
              className={`${inputClass} mt-1.5 font-medium`}
            >
              {salons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-3">
            <StatusBadge status={salon.status} />
          </div>
        </>
      }
    >
      {salon.status !== "approved" && (
        <p className="mb-8 rounded-2xl bg-amber-50 px-5 py-4 text-sm text-amber-900">
          {salon.status === "draft"
            ? "The SalonConnect team is preparing your website. You can check your services and staff before it goes live."
            : "Your salon is suspended and hidden from customers. Contact the SalonConnect team."}
        </p>
      )}
      {/* Remount on salon change so open forms never carry over to another salon. */}
      <div key={salon.id}>{children}</div>
    </DashboardShell>
  );
}
