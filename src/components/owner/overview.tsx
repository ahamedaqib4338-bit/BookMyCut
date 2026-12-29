"use client";

import { CalendarCheck, Coffee } from "lucide-react";
import { isEarning, isUpcoming } from "@/lib/actions";
import { formatDate, formatDuration, formatTime, lkr, todayKey } from "@/lib/format";
import { DashboardOverviewSection } from "../overview-section";
import { PageTitle, Stats } from "../dashboard-shell";
import { Avatar, ButtonLink, EmptyState, StatusBadge } from "../ui";
import { BookingActions } from "./booking-actions";
import { useOwnerSalon } from "./owner-shell";

export function OwnerOverview() {
  const { salon, bookings } = useOwnerSalon();
  const today = todayKey();
  const todays = bookings
    .filter((b) => b.date === today && b.status !== "cancelled" && b.status !== "rejected")
    .sort((a, b) => a.time.localeCompare(b.time));
  const pending = bookings
    .filter((b) => b.status === "pending" && isUpcoming(b))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const revenue = bookings.filter(isEarning).reduce((sum, b) => sum + b.price, 0);

  return (
    <>
      <PageTitle
        title={`Hello, ${salon.ownerName.split(" ")[0]}`}
        action={
          salon.status === "approved" && (
            <ButtonLink href={`/salons/${salon.id}`} variant="secondary" size="sm">
              View public page
            </ButtonLink>
          )
        }
      >
        {formatDate(today, true)}
      </PageTitle>
      <Stats
        items={[
          { label: "Total appointments", value: bookings.length },
          { label: "Today", value: todays.length },
          { label: "Pending requests", value: pending.length },
          { label: "Completed", value: bookings.filter((b) => b.status === "completed").length },
          { label: "Estimated revenue", value: lkr(revenue), note: "Confirmed and completed" },
        ]}
      />
      <div className="mt-10 grid gap-10 xl:grid-cols-2">
        <DashboardOverviewSection title="Waiting for your reply">
          {pending.length ? (
            <ul className="space-y-3">
              {pending.slice(0, 5).map((b) => (
                <li key={b.id} className="card p-5">
                  <div className="flex items-start gap-4">
                    <Avatar name={b.customerName} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{b.customerName}</p>
                      <p className="text-sm text-muted">
                        {b.serviceName} with {b.staffName}
                      </p>
                      <p className="mt-1 text-sm">
                        {formatDate(b.date)}, {formatTime(b.time)}
                      </p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">{lkr(b.price)}</span>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <BookingActions booking={b} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CalendarCheck} title="All caught up">
              New booking requests will appear here.
            </EmptyState>
          )}
        </DashboardOverviewSection>
        <DashboardOverviewSection title="Today's schedule" href="/owner/appointments">
          {todays.length ? (
            <ol className="card divide-y divide-line">
              {todays.map((b) => (
                <li key={b.id} className="flex items-center gap-4 p-4 sm:px-5">
                  <span className="w-18 shrink-0 text-sm font-semibold tabular-nums">{formatTime(b.time)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{b.customerName}</span>
                    <span className="block text-sm text-muted">
                      {b.serviceName}, {formatDuration(b.duration)}, {b.staffName}
                    </span>
                  </span>
                  <StatusBadge status={b.status} />
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState icon={Coffee} title="Nothing booked today">
              A good day to update your services or photos.
            </EmptyState>
          )}
        </DashboardOverviewSection>
      </div>
    </>
  );
}
