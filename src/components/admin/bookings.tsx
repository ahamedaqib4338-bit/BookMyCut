"use client";

import { CalendarSearch } from "lucide-react";
import { useState } from "react";
import { isEarning } from "@/lib/actions";
import { formatDate, formatTime, lkr } from "@/lib/format";
import { useDb } from "@/lib/store";
import type { Booking } from "@/lib/types";
import { PageTitle } from "../dashboard-shell";
import { DataTable } from "../data-table";
import { Button, EmptyState, inputClass, StatusBadge } from "../ui";

export const BookingTable = ({ rows }: { rows: Booking[] }) => (
  <DataTable
    rows={rows}
    columns={[
      { header: "Reference", cell: (b) => <span className="whitespace-nowrap tabular-nums text-muted">{b.id}</span> },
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

export const newestFirst = (bookings: Booking[]) =>
  [...bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

const PAGE = 25;

export function AdminBookings() {
  const { bookings, salons } = useDb();
  const [salonId, setSalonId] = useState("");
  const [shown, setShown] = useState(PAGE);
  const rows = newestFirst(bookings.filter((b) => !salonId || b.salonId === salonId));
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
        {salons.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      {rows.length ? (
        <BookingTable rows={rows.slice(0, shown)} />
      ) : (
        <EmptyState icon={CalendarSearch} title="No bookings yet">
          This salon hasn&apos;t received any bookings.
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
