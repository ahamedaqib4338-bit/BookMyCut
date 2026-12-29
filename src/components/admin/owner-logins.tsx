"use client";

import { useRouter } from "next/navigation";
import { Copy } from "lucide-react";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { PageTitle } from "../dashboard-shell";
import { DataTable } from "../data-table";
import { toast } from "../toast";
import { Button, ConfirmDialog, Modal } from "../ui";

export interface OwnerRow {
  id: string;
  salon: string;
  owner: string;
  email: string;
  live: boolean;
  joined: boolean;
  invitedUntil: string | null;
  expired: boolean;
}

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Colombo" });

const access = (r: OwnerRow) => {
  if (r.joined) return r.invitedUntil && !r.expired ? "Has a login, new link sent" : "Has a login";
  if (r.invitedUntil) return r.expired ? "Link expired" : `Invited, link works until ${day(r.invitedUntil)}`;
  return r.live ? "Not invited" : "Publish the salon first";
};

const problem = (e: { code?: string; message: string }) =>
  e.code === "P0001" || e.code === "42501" ? e.message : "Something went wrong. Check your connection and try again.";

export function OwnerLogins({ rows }: { rows: OwnerRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{ salon: string; text: string } | null>(null);
  const [removing, setRemoving] = useState<OwnerRow | null>(null);

  const invite = async (r: OwnerRow) => {
    setBusy(r.id);
    const { data, error } = await createClient().rpc("create_invitation", { p_salon: r.id });
    setBusy("");
    if (error) return toast(problem(error), "error");
    setMessage({
      salon: r.salon,
      text: `Hello ${r.owner.split(" ")[0] || "there"}, here is your private link to manage ${r.salon} on SalonConnect:\n\n${window.location.origin}/invite/${data}\n\nIt works once, for 7 days, with this email address: ${r.email}\nPlease don't share it.`,
    });
    router.refresh();
  };

  const remove = async (r: OwnerRow) => {
    const { error } = await createClient().rpc("remove_owner_access", { p_salon: r.id });
    if (error) return toast(problem(error), "error");
    toast(`Access to ${r.salon} removed`);
    router.refresh();
  };

  return (
    <>
      <PageTitle title="Owner logins">Give each salon&apos;s verified owner a private link to create their login.</PageTitle>
      <DataTable
        rows={rows}
        columns={[
          { header: "Salon", cell: (r) => <span className="font-medium">{r.salon}</span> },
          {
            header: "Verified owner",
            cell: (r) => (
              <>
                {r.owner}
                <span className="block break-all text-muted">{r.email}</span>
              </>
            ),
          },
          { header: "Access", cell: access },
        ]}
        actions={(r) => (
          <>
            {r.live && (
              <Button
                size="sm"
                variant={r.joined || r.invitedUntil ? "secondary" : "primary"}
                disabled={busy === r.id}
                aria-label={`Create an invitation link for ${r.salon}`}
                onClick={() => invite(r)}
              >
                {r.joined || r.invitedUntil ? "New link" : "Create link"}
              </Button>
            )}
            {(r.joined || r.invitedUntil) && (
              <Button size="sm" variant="danger" aria-label={`Remove access to ${r.salon}`} onClick={() => setRemoving(r)}>
                Remove
              </Button>
            )}
          </>
        )}
      />
      {message && (
        <Modal title={`Invitation for ${message.salon}`} onClose={() => setMessage(null)}>
          <p className="text-sm text-muted">
            Nothing is sent automatically. Copy this into WhatsApp or email now, because the link can&apos;t be shown again.
          </p>
          <p className="mt-4 whitespace-pre-line break-words rounded-2xl border border-line p-5 text-sm leading-relaxed">
            {message.text}
          </p>
          <Button
            className="mt-5"
            onClick={() =>
              navigator.clipboard.writeText(message.text).then(
                () => toast("Message copied"),
                () => toast("Couldn't copy. Select the text instead.", "error"),
              )
            }
          >
            <Copy className="size-4" /> Copy message
          </Button>
        </Modal>
      )}
      {removing && (
        <ConfirmDialog
          title={`Remove access to ${removing.salon}?`}
          action="Remove access"
          keep="Keep access"
          onClose={() => setRemoving(null)}
          onConfirm={() => remove(removing)}
        >
          The owner can no longer manage this salon, and any unused link stops working. The salon itself stays as it is.
        </ConfirmDialog>
      )}
    </>
  );
}
