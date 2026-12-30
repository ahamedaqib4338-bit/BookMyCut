"use client";

import { CalendarDays, LayoutDashboard, List, MessageCircle, Scissors, Settings2, Store, Users } from "lucide-react";
import { createContext, useContext, type ReactNode } from "react";
import { viewAsSalon } from "@/lib/actions";
import { withBrowserIds } from "@/lib/browser-salon";
import { useDb } from "@/lib/store";
import type { OwnerSalon } from "@/lib/types";
import type { Viewer } from "@/lib/viewer";
import { DashboardShell } from "../dashboard-shell";
import { WithViewer } from "../session-sync";
import { inputClass, StatusBadge } from "../ui";

/** Set by the practice pages, which show a sample salon without a login. */
export const Practice = createContext("");

const Owner = createContext<{ viewer: Viewer; salons: OwnerSalon[] } | null>(null);

/** The salon being managed, exactly as saved, for the screens that edit it. Only use inside OwnerShell. */
export function useSavedSalon() {
  const { session } = useDb();
  const { viewer, salons } = useContext(Owner)!;
  const id = session?.role === "owner" ? session.salonId : "";
  return { viewer, salon: salons.find((s) => s.id === id) ?? salons[0] };
}

/**
 * The salon with its bookings and chats, which are still in the browser, so its services and people carry the
 * browser's ids. Only use inside OwnerShell or PracticeShell.
 */
export function useOwnerSalon() {
  const { salons, bookings, inquiries, session } = useDb();
  const practice = useContext(Practice);
  const mine = useContext(Owner)?.salons ?? [];
  const id = practice || (session?.role === "owner" ? session.salonId : "");
  const saved = mine.find((s) => s.id === id) ?? mine[0];
  return {
    /** Where this dashboard's pages start */
    base: practice ? "/barber" : "/owner",
    salon: practice ? salons.find((s) => s.id === practice)! : withBrowserIds(saved, salons),
    bookings: bookings.filter((b) => b.salonId === id),
    inquiries: inquiries.filter((q) => q.salonId === id),
  };
}

export const OwnerShell = ({
  viewer,
  salons,
  children,
}: {
  viewer: Viewer;
  salons: OwnerSalon[];
  children: ReactNode;
}) => (
  <Owner value={{ viewer, salons }}>
    <WithViewer viewer={viewer}>
      <Shell mine={viewer.salons}>{children}</Shell>
    </WithViewer>
  </Owner>
);

function Shell({ mine, children }: { mine: Viewer["salons"]; children: ReactNode }) {
  const { salon, inquiries } = useOwnerSalon();
  const unread = inquiries.filter((q) => q.unreadBySalon).length;
  return (
    <DashboardShell
      nav={[
        { href: "/owner", label: "Calendar", icon: CalendarDays },
        { href: "/owner/messages", label: "Messages", icon: MessageCircle, badge: unread },
        { href: "/owner/appointments", label: "All bookings", icon: List },
        { href: "/owner/services", label: "Services", icon: Scissors },
        { href: "/owner/staff", label: "Staff", icon: Users },
        { href: "/owner/profile", label: "Salon profile", icon: Store },
        { href: "/owner/preferences", label: "Settings", icon: Settings2 },
        { href: "/owner/overview", label: "Overview", icon: LayoutDashboard },
      ]}
      header={
        <div className="flex items-center justify-between gap-3 lg:block">
          {mine.length > 1 ? (
            <label className="block text-xs text-muted">
              Managing
              <select
                value={salon.id}
                onChange={(e) => viewAsSalon(e.target.value, mine.find((s) => s.slug === e.target.value)!.name)}
                className={`${inputClass} mt-1.5 font-medium`}
              >
                {mine.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="font-medium">{salon.name}</p>
          )}
          <div className="lg:mt-3">
            <StatusBadge status={salon.status} />
          </div>
        </div>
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
