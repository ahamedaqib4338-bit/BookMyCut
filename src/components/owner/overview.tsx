"use client";

import { CalendarCheck, Coffee } from "lucide-react";
import { inquiryState, isEarning } from "@/lib/actions";
import { formatDate, formatDuration, formatTime, lkr, todayKey } from "@/lib/format";
import { DashboardOverviewSection } from "../overview-section";
import { PageTitle, Stats } from "../dashboard-shell";
import { InquiryList } from "../inquiry-chat";
import { ButtonLink, EmptyState, StatusBadge } from "../ui";
import { useOwnerSalon, useSavedSalon } from "./owner-shell";

export function OwnerOverview() {
  const { salon, bookings: all, inquiries } = useOwnerSalon();
  const { viewer } = useSavedSalon();
  // An offer nobody has paid for isn't a booking yet.
  const bookings = all.filter((b) => b.status !== "pending");
  const today = todayKey();
  const todays = bookings
    .filter((b) => b.date === today && b.status !== "cancelled" && b.status !== "rejected")
    .sort((a, b) => a.time.localeCompare(b.time));
  const waiting = inquiries.filter((q) => inquiryState(q, all).state === "asked");
  const revenue = bookings.filter(isEarning).reduce((sum, b) => sum + b.price, 0);

  return (
    <>
      <PageTitle
        title={`Hello, ${viewer.name.split(" ")[0]}`}
        action={
          salon.status === "approved" && (
            <ButtonLink href={`/s/${salon.id}`} variant="secondary" size="sm">
              View my website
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
          { label: "Inquiries to answer", value: waiting.length },
          { label: "Completed", value: bookings.filter((b) => b.status === "completed").length },
          { label: "Estimated revenue", value: lkr(revenue), note: "Confirmed and completed" },
        ]}
      />
      <div className="mt-10 grid gap-10 xl:grid-cols-2">
        <DashboardOverviewSection title="Waiting for your answer" href="/owner/messages">
          {waiting.length ? (
            <InquiryList items={waiting.slice(0, 5)} bookings={all} side="salon" href={(id) => `/owner/messages/${id}`} />
          ) : (
            <EmptyState icon={CalendarCheck} title="All caught up">
              New inquiries will appear here.
            </EmptyState>
          )}
        </DashboardOverviewSection>
        <DashboardOverviewSection title="Today's schedule" href="/owner">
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
