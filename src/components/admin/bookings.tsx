"use client";

import { CalendarSearch } from "lucide-react";
import { useState } from "react";
import { isEarning } from "@/lib/actions";
import { bookingRef } from "@/lib/bookings";
import { formatDate, formatTime, lkr } from "@/lib/format";
import type { Booking } from "@/lib/types";
import { PageTitle } from "../dashboard-shell";
import { DataTable } from "../data-table";
import { Button, EmptyState, inputClass, StatusBadge } from "../ui";

export const BookingTable = ({ rows }: { rows: Booking[] }) => (
  <DataTable
    rows={rows}
    columns={[
      { header: "Reference", cell: (b) => <span className="whitespace-nowrap tabular-nums text-muted">{bookingRef(b)}</span> },
      { header: "Customer", cell: (b) => <span className="font-medium">{b.customerName}</span> },
      { header: "Salon", cell: (b) => b.salonName },
      { header: "Service", cell: (b) => b.serviceName },
      {
        header: "Appointment",
        cell: (b) => `${formatDate(b.date)}, ${formatTime(b.time)}`,
        className: "whitespace-nowrap",
      },
      { header: "Fee", cell: (b) => (isEarning(b) ? lkr(b.fee) : "None"), className: "whitespace-nowrap" },
      { header: "Status", cell: (b) => <StatusBadge status={b.status} /> },
    ]}
  />
);

const PAGE = 25;

/** `bookings` come newest first. */
export function AdminBookings({ bookings }: { bookings: Booking[] }) {
  const salons = [...new Map(bookings.map((b) => [b.salonId, b.salonName]))].sort((a, b) => a[1].localeCompare(b[1]));
  const [salonId, setSalonId] = useState("");
  const [shown, setShown] = useState(PAGE);
  const rows = bookings.filter((b) => !salonId || b.salonId === salonId);
  return (
    <>
      <PageTitle title="Bookings">{rows.length} across the platform, newest first.</PageTitle>
      <select
        aria-label="Salon"
        value={salonId}
        onChange={(e) => {
          setSalonId(e.target.value);
          setShown(PAGE);
        }}
        className={`${inputClass} mb-5 max-w-sm`}
      >
        <option value="">All salons</option>
        {salons.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      {rows.length ? (
        <BookingTable rows={rows.slice(0, shown)} />
      ) : (
        <EmptyState icon={CalendarSearch} title="No bookings yet">
          They will appear here when customers book.
        </EmptyState>
      )}
      {rows.length > shown && (
        <div className="mt-6 text-center">
          <Button variant="secondary" onClick={() => setShown(shown + PAGE)}>
            Show more
          </Button>
        </div>
      )}
    </>
  );
}
