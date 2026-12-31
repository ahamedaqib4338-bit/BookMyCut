"use client";

import { Inbox } from "lucide-react";
import { useState } from "react";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { Enquiry } from "@/lib/types";
import { PageTitle } from "../dashboard-shell";
import { toast } from "../toast";
import { Button, ButtonLink, EmptyState, Tabs } from "../ui";
import { useSave } from "../use-save";

export function EnquiryList({ items }: { items: Enquiry[] }) {
  const { busy, save } = useSave();
  const decline = async ({ id, salonName }: Enquiry) => {
    // Asking for the row back turns "nothing was changed" into an error.
    const request = createClient().from("enquiries").update({ status: "declined" }).eq("id", id).select("id").single();
    const error = await save(request, `${salonName} was declined`);
    if (error) toast(error, "error");
  };
  return (
    <ul className="grid gap-4 xl:grid-cols-2">
      {items.map((e) => (
        <li key={e.id} className="card flex flex-col p-6">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="font-display text-xl">{e.salonName}</h3>
            <span className="shrink-0 text-sm text-muted">{formatDate(e.createdOn)}</span>
          </div>
          <p className="mt-1 break-words text-sm text-muted">
            {e.contactName}, {e.city}
            <br />
            {e.phone}, {e.email}
          </p>
          <p className="mb-5 mt-3 text-sm">{e.message}</p>
          <div className="mt-auto flex flex-wrap gap-2">
            {e.status !== "accepted" && (
              <ButtonLink href={`/admin/salons/new?enquiry=${e.id}`} size="sm" aria-label={`Create website for ${e.salonName}`}>
                Create website
              </ButtonLink>
            )}
            {e.status === "new" && (
              <Button
                variant="danger"
                size="sm"
                aria-label={`Decline ${e.salonName}`}
                disabled={busy}
                onClick={() => decline(e)}
              >
                Decline
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

const LABELS = { new: "New", accepted: "Accepted", declined: "Declined" };

export function AdminEnquiries({ enquiries }: { enquiries: Enquiry[] }) {
  const [tab, setTab] = useState<Enquiry["status"]>("new");
  const items = enquiries.filter((e) => e.status === tab);
  return (
    <>
      <PageTitle title="Enquiries">Salons asking to join. Verify them, then create their website.</PageTitle>
      <div className="mb-6">
        <Tabs
          value={tab}
          onChange={setTab}
          options={(Object.keys(LABELS) as Enquiry["status"][]).map((value) => ({
            value,
            label: LABELS[value],
            count: enquiries.filter((e) => e.status === value).length,
          }))}
        />
      </div>
      {items.length ? (
        <EnquiryList items={items} />
      ) : (
        <EmptyState icon={Inbox} title="Nothing here">
          Enquiries from the For Salons page will appear here.
        </EmptyState>
      )}
    </>
  );
}
