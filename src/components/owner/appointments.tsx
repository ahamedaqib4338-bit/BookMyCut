"use client";

import { CalendarSearch } from "lucide-react";
import { useState } from "react";
import { isOfferLive } from "@/lib/availability";
import { bookingRef } from "@/lib/bookings";
import { formatDate, formatTime, lkr, todayKey } from "@/lib/format";
import type { Booking, BookingStatus } from "@/lib/types";
import { PageTitle } from "../dashboard-shell";
import { DataTable } from "../data-table";
import { Button, EmptyState, inputClass, StatusBadge, Tabs } from "../ui";
import { BookingActions } from "./booking-actions";
import { useOwnerSalon } from "./owner-shell";

type Filter = "all" | BookingStatus;
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Waiting for payment" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export function OwnerAppointments() {
  const { salon, bookings: all } = useOwnerSalon();
  // An offer that ran out was never a booking.
  const bookings = all.filter((b) => b.status !== "pending" || isOfferLive(b));
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [date, setDate] = useState("");
  const [staff, setStaff] = useState("");

  const term = q.trim().toLowerCase();
  const matching = bookings.filter(
    (b) =>
      (!term || `${b.customerName} ${b.serviceName} ${bookingRef(b)}`.toLowerCase().includes(term)) &&
      (!date || b.date === date) &&
      (!staff || b.staffId === staff),
  );
  // Soonest first for what's ahead, then most recent first for the past.
  const today = todayKey();
  const key = (b: Booking) => b.date + b.time;
  const rows = matching
    .filter((b) => filter === "all" || b.status === filter)
    .sort((a, b) => {
      const aNext = a.date >= today;
      const bNext = b.date >= today;
      if (aNext !== bNext) return aNext ? -1 : 1;
      return aNext ? key(a).localeCompare(key(b)) : key(b).localeCompare(key(a));
    });

  return (
    <>
      <PageTitle title="All bookings" />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <input
          type="search"
          aria-label="Search appointments"
          placeholder="Customer, service or reference"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className={inputClass}
        />
        <select aria-label="Staff member" value={staff} onChange={(e) => setStaff(e.target.value)} className={inputClass}>
          <option value="">All staff</option>
          {salon.staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Appointment date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={inputClass}
        />
      </div>
      <div className="mb-5">
        <Tabs
          value={filter}
          onChange={setFilter}
          options={FILTERS.map((f) => ({
            ...f,
            count: matching.filter((b) => f.value === "all" || b.status === f.value).length,
          }))}
        />
      </div>
      {rows.length ? (
        <DataTable
          rows={rows}
          columns={[
            { header: "Customer", cell: (b) => <span className="font-medium">{b.customerName}</span> },
            {
              header: "Service",
              cell: (b) => (
                <>
                  {b.serviceName}
                  <span className="block text-muted">{lkr(b.price)}</span>
                </>
              ),
            },
            { header: "Staff", cell: (b) => b.staffName },
            { header: "Date", cell: (b) => formatDate(b.date), className: "whitespace-nowrap" },
            { header: "Time", cell: (b) => formatTime(b.time), className: "whitespace-nowrap tabular-nums" },
            { header: "Status", cell: (b) => <StatusBadge status={b.status} /> },
          ]}
          actions={(b) =>
            b.status === "confirmed" ? <BookingActions booking={b} /> : null
          }
        />
      ) : (
        <EmptyState
          icon={CalendarSearch}
          title="No appointments here"
          action={
            bookings.length > 0 && (
              <Button
                variant="secondary"
                onClick={() => {
                  setFilter("all");
                  setQ("");
                  setDate("");
                  setStaff("");
                }}
              >
                Clear filters
              </Button>
            )
          }
        >
          {bookings.length ? "Nothing matches these filters." : "Bookings from customers will appear here."}
        </EmptyState>
      )}
    </>
  );
}
