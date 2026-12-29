"use client";

import { UserSearch } from "lucide-react";
import { useState } from "react";
import { isEarning, updateCustomer } from "@/lib/actions";
import { formatDate, lkr } from "@/lib/format";
import { useDb } from "@/lib/store";
import { PageTitle } from "../dashboard-shell";
import { DataTable } from "../data-table";
import { toast } from "../toast";
import { Avatar, Button, EmptyState, inputClass } from "../ui";

export function AdminCustomers() {
  const { customers, bookings } = useDb();
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const rows = customers.filter((c) => !term || `${c.name} ${c.email} ${c.phone} ${c.city}`.toLowerCase().includes(term));
  return (
    <>
      <PageTitle title="Customers" />
      <input
        type="search"
        aria-label="Search customers"
        placeholder="Name, email, phone or city"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className={`${inputClass} mb-5 max-w-sm`}
      />
      {rows.length ? (
        <DataTable
          rows={rows}
          columns={[
            {
              header: "Customer",
              cell: (c) => (
                <span className="flex items-center gap-3 text-left">
                  <Avatar name={c.name} className="size-9 text-xs" />
                  <span>
                    <span className="block font-medium">{c.name}</span>
                    <span className="block break-all text-muted">{c.email}</span>
                  </span>
                </span>
              ),
            },
            { header: "Phone", cell: (c) => c.phone, className: "whitespace-nowrap" },
            { header: "City", cell: (c) => c.city },
            { header: "Joined", cell: (c) => formatDate(c.joinedOn), className: "whitespace-nowrap" },
            { header: "Bookings", cell: (c) => bookings.filter((b) => b.customerId === c.id).length },
            {
              header: "Spent",
              className: "whitespace-nowrap tabular-nums",
              cell: (c) =>
                lkr(
                  bookings.filter((b) => b.customerId === c.id && isEarning(b)).reduce((n, b) => n + b.price + b.fee, 0),
                ),
            },
            { header: "Account", cell: (c) => (c.status === "active" ? "Active" : "Suspended") },
          ]}
          actions={(c) => {
            const active = c.status === "active";
            return (
              <Button
                size="sm"
                variant={active ? "danger" : "secondary"}
                aria-label={`${active ? "Suspend" : "Reactivate"} ${c.name}`}
                onClick={() => {
                  updateCustomer(c.id, { status: active ? "suspended" : "active" });
                  toast(`${c.name} ${active ? "can no longer log in" : "can log in again"}`);
                }}
              >
                {active ? "Suspend" : "Reactivate"}
              </Button>
            );
          }}
        />
      ) : (
        <EmptyState icon={UserSearch} title="No customers found">
          Try a different search.
        </EmptyState>
      )}
    </>
  );
}
