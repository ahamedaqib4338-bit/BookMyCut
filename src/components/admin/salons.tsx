"use client";

import { Plus, Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatDate } from "@/lib/format";
import { createClient, problem } from "@/lib/supabase/client";
import type { AdminSalon, SalonStatus } from "@/lib/types";
import { PageTitle } from "../dashboard-shell";
import { DataTable } from "../data-table";
import { toast } from "../toast";
import { Button, ButtonLink, ConfirmDialog, EmptyState, inputClass, StatusBadge, Tabs } from "../ui";

export function SalonActions({ salon: s }: { salon: AdminSalon }) {
  const [suspending, setSuspending] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const set = async (status: SalonStatus, message: string) => {
    setBusy(true);
    const { error } = await createClient().rpc("set_salon_status", { p_salon: s.dbId, p_status: status });
    setBusy(false);
    if (error) return toast(problem(error), "error");
    toast(message);
    router.refresh();
  };
  if (s.status === "approved")
    return (
      <>
        <Button size="sm" variant="danger" disabled={busy} aria-label={`Suspend ${s.name}`} onClick={() => setSuspending(true)}>
          Suspend
        </Button>
        {suspending && (
          <ConfirmDialog
            title={`Suspend ${s.name}?`}
            action="Suspend salon"
            keep="Keep it live"
            onClose={() => setSuspending(false)}
            onConfirm={() => set("suspended", `${s.name} is suspended`)}
          >
            Customers won&apos;t see it or make new bookings. Existing appointments stay in place, and you can reinstate
            it later.
          </ConfirmDialog>
        )}
      </>
    );
  if (s.status === "draft") return null;
  return (
    <Button size="sm" disabled={busy} aria-label={`Reinstate ${s.name}`} onClick={() => set("approved", `${s.name} is live again`)}>
      Reinstate
    </Button>
  );
}

type Filter = "all" | SalonStatus;
const LABELS: Record<Filter, string> = {
  all: "All",
  draft: "Drafts",
  approved: "Live",
  suspended: "Suspended",
};

export function AdminSalons({ salons }: { salons: AdminSalon[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const matching = salons.filter((s) => !term || `${s.name} ${s.city} ${s.ownerName}`.toLowerCase().includes(term));
  const rows = matching.filter((s) => filter === "all" || s.status === filter);
  return (
    <>
      <PageTitle
        title="Salons"
        action={
          <ButtonLink href="/admin/salons/new">
            <Plus className="size-4" /> Create salon
          </ButtonLink>
        }
      >
        Only administrators can add salons.
      </PageTitle>
      <input
        type="search"
        aria-label="Search salons"
        placeholder="Salon, city or owner"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className={`${inputClass} mb-4 max-w-sm`}
      />
      <div className="mb-5">
        <Tabs
          value={filter}
          onChange={setFilter}
          options={(Object.keys(LABELS) as Filter[]).map((value) => ({
            value,
            label: LABELS[value],
            count: matching.filter((s) => value === "all" || s.status === value).length,
          }))}
        />
      </div>
      {rows.length ? (
        <DataTable
          rows={rows}
          columns={[
            {
              header: "Salon",
              cell: (s) => (
                <>
                  <span className="font-medium">{s.name}</span>
                  <span className="block text-muted">{s.area}</span>
                </>
              ),
            },
            { header: "Owner", cell: (s) => s.ownerName },
            { header: "City", cell: (s) => s.city },
            { header: "Added", cell: (s) => formatDate(s.registeredOn), className: "whitespace-nowrap" },
            { header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
          ]}
          actions={(s) => (
            <>
              <ButtonLink href={`/s/${s.id}`} variant="ghost" size="sm" aria-label={`View ${s.name} website`}>
                View
              </ButtonLink>
              <ButtonLink
                href={`/admin/salons/${s.id}/edit`}
                variant="secondary"
                size="sm"
                aria-label={`Edit ${s.name}`}
              >
                {s.status === "draft" ? "Continue setup" : "Edit"}
              </ButtonLink>
              <SalonActions salon={s} />
            </>
          )}
        />
      ) : (
        <EmptyState icon={Store} title="No salons here">
          Nothing matches this filter.
        </EmptyState>
      )}
    </>
  );
}
