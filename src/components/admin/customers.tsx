"use client";

import { UserSearch } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { Customer } from "@/lib/types";
import { PageTitle } from "../dashboard-shell";
import { DataTable } from "../data-table";
import { toast } from "../toast";
import { Avatar, Button, EmptyState, inputClass } from "../ui";

/** `capped` means there are more customers than one page load returns. */
export function AdminCustomers({ customers, capped }: { customers: Customer[]; capped: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const rows = customers.filter((c) => !term || `${c.name} ${c.email} ${c.phone} ${c.city}`.toLowerCase().includes(term));

  const setStatus = async (c: Customer, status: Customer["status"]) => {
    setBusy(c.id);
    const { error } = await createClient().rpc("set_customer_status", { p_customer: c.id, p_status: status });
    setBusy("");
    if (error)
      return toast(
        error.code === "P0001" || error.code === "42501" ? error.message : "Something went wrong. Check your connection and try again.",
        "error",
      );
    toast(`${c.name || c.email} ${status === "suspended" ? "can no longer make bookings" : "can book again"}`);
    router.refresh();
  };

  return (
    <>
      <PageTitle title="Customers">
        {capped ? `Showing the newest ${customers.length} customers.` : "Everyone who has signed up to book."}
      </PageTitle>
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
            { header: "Account", cell: (c) => (c.status === "active" ? "Active" : "Suspended") },
          ]}
          actions={(c) => {
            const active = c.status === "active";
            return (
              <Button
                size="sm"
                variant={active ? "danger" : "secondary"}
                aria-label={`${active ? "Suspend" : "Reactivate"} ${c.name}`}
                disabled={busy === c.id}
                onClick={() => setStatus(c, active ? "suspended" : "active")}
              >
                {active ? "Suspend" : "Reactivate"}
              </Button>
            );
          }}
        />
      ) : (
        <EmptyState icon={UserSearch} title={term ? "No customers found" : "No customers yet"}>
          {term ? "Try a different search." : "People appear here when they sign up."}
        </EmptyState>
      )}
    </>
  );
}
