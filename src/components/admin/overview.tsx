"use client";

import { BadgeCheck, MapPin } from "lucide-react";
import { isEarning } from "@/lib/actions";
import { formatDate, lkr, PLATFORM_FEE } from "@/lib/format";
import { useDb } from "@/lib/store";
import { PageTitle, Stats } from "../dashboard-shell";
import { DashboardOverviewSection } from "../overview-section";
import { Photo } from "../photo";
import { ButtonLink, EmptyState } from "../ui";
import { BookingTable, newestFirst } from "./bookings";
import { SalonActions } from "./salons";

export function AdminOverview() {
  const { salons, customers, bookings } = useDb();
  const pending = salons.filter((s) => s.status === "pending");
  const earning = bookings.filter(isEarning);
  return (
    <>
      <PageTitle title="Platform overview" />
      <Stats
        items={[
          {
            label: "Registered salons",
            value: salons.length,
            note: `${salons.filter((s) => s.status === "approved").length} live`,
          },
          { label: "Customers", value: customers.length },
          { label: "Appointments", value: bookings.length },
          {
            label: "Platform revenue",
            value: lkr(earning.reduce((sum, b) => sum + b.fee, 0)),
            note: `${earning.length} successful bookings at LKR ${PLATFORM_FEE}`,
          },
        ]}
      />
      <div className="mt-10 space-y-10">
        <DashboardOverviewSection title="Salon approval requests" href="/admin/salons">
          {pending.length ? (
            <ul className="grid gap-4 xl:grid-cols-2">
              {pending.map((s) => (
                <li key={s.id} className="card flex flex-col gap-5 p-5 sm:flex-row">
                  <div className="relative h-32 shrink-0 overflow-hidden rounded-2xl bg-sand sm:h-auto sm:w-32">
                    <Photo src={s.cover} alt="" sizes="(max-width: 640px) 100vw, 128px" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-xl">{s.name}</h3>
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                      <MapPin className="size-3.5" /> {s.area}, {s.city}
                    </p>
                    <p className="mt-2 line-clamp-2 text-sm">{s.description}</p>
                    <p className="mt-2 text-sm text-muted">
                      {s.ownerName}, registered {formatDate(s.registeredOn)}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <SalonActions salon={s} />
                      <ButtonLink href={`/salons/${s.id}`} variant="ghost" size="sm">
                        Preview
                      </ButtonLink>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={BadgeCheck} title="No salons waiting">
              New registrations will appear here for review.
            </EmptyState>
          )}
        </DashboardOverviewSection>
        <DashboardOverviewSection title="Recent bookings" href="/admin/bookings">
          <BookingTable rows={newestFirst(bookings).slice(0, 8)} />
        </DashboardOverviewSection>
      </div>
    </>
  );
}
