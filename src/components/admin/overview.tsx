"use client";

import { CalendarSearch, Inbox, Plus } from "lucide-react";
import { isEarning } from "@/lib/actions";
import { lkr, PLATFORM_FEE } from "@/lib/format";
import { salonProblems } from "@/lib/salon-rules";
import type { AdminSalon, Booking, Enquiry } from "@/lib/types";
import { PageTitle, Stats } from "../dashboard-shell";
import { DashboardOverviewSection } from "../overview-section";
import { ButtonLink, EmptyState } from "../ui";
import { BookingTable } from "./bookings";
import { EnquiryList } from "./enquiries";

export function AdminOverview({
  salons,
  enquiries,
  bookings,
  customers,
}: {
  salons: AdminSalon[];
  enquiries: Enquiry[];
  /** Newest first */
  bookings: Booking[];
  /** How many, or "1000+" when there are too many to count at once */
  customers: string;
}) {
  const waiting = enquiries.filter((e) => e.status === "new");
  const drafts = salons.filter((s) => s.status === "draft");
  const earning = bookings.filter(isEarning);
  return (
    <>
      <PageTitle
        title="Platform overview"
        action={
          <ButtonLink href="/admin/salons/new">
            <Plus className="size-4" /> Create salon
          </ButtonLink>
        }
      />
      <Stats
        items={[
          {
            label: "Registered salons",
            value: salons.length,
            note: `${salons.filter((s) => s.status === "approved").length} live`,
          },
          { label: "Customers", value: customers },
          { label: "Appointments", value: bookings.length },
          {
            label: "Platform revenue",
            value: lkr(earning.reduce((sum, b) => sum + b.fee, 0)),
            note: `${earning.length} successful bookings at LKR ${PLATFORM_FEE}`,
          },
        ]}
      />
      <div className="mt-10 space-y-10">
        <DashboardOverviewSection title="Salons asking to join" href="/admin/enquiries">
          {waiting.length ? (
            <EnquiryList items={waiting.slice(0, 4)} />
          ) : (
            <EmptyState icon={Inbox} title="No new enquiries">
              Salons that ask to join will appear here.
            </EmptyState>
          )}
        </DashboardOverviewSection>
        {drafts.length > 0 && (
          <DashboardOverviewSection title="Unfinished websites" href="/admin/salons">
            <ul className="card divide-y divide-line">
              {drafts.map((s) => {
                const left = salonProblems(s, salons).length;
                return (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
                    <div>
                      <p className="font-medium">{s.name}</p>
                      <p className="text-sm text-muted">
                        {left ? `${left} ${left === 1 ? "thing" : "things"} left before it can go live` : "Ready to publish"}
                      </p>
                    </div>
                    <ButtonLink
                      href={`/admin/salons/${s.id}/edit`}
                      variant="secondary"
                      size="sm"
                      aria-label={`Continue ${s.name}`}
                    >
                      Continue setup
                    </ButtonLink>
                  </li>
                );
              })}
            </ul>
          </DashboardOverviewSection>
        )}
        <DashboardOverviewSection title="Recent bookings" href="/admin/bookings">
          {bookings.length ? (
            <BookingTable rows={bookings.slice(0, 8)} />
          ) : (
            <EmptyState icon={CalendarSearch} title="No bookings yet">
              They will appear here when customers book.
            </EmptyState>
          )}
        </DashboardOverviewSection>
      </div>
    </>
  );
}
