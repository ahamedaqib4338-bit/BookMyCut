"use client";

import { useState } from "react";
import { hasStarted } from "@/lib/actions";
import { formatDate, formatTime } from "@/lib/format";
import type { Booking } from "@/lib/types";
import { toast } from "../toast";
import { Button, ConfirmDialog } from "../ui";
import { useOwnerSalon } from "./owner-shell";

export function BookingActions({ booking: b }: { booking: Booking }) {
  const { act } = useOwnerSalon();
  const [cancelling, setCancelling] = useState(false);
  const [saving, setSaving] = useState(false);
  const change = async (status: "completed" | "cancelled", text: string) => {
    setSaving(true);
    const result = await act.setStatus(b, status);
    setSaving(false);
    toast(result.ok ? text : result.error, result.ok ? "ok" : "error");
  };
  if (b.status === "confirmed")
    return (
      <>
        {hasStarted(b) && (
          <Button
            size="sm"
            variant="soft"
            aria-label={`Mark ${b.customerName}'s appointment as completed`}
            disabled={saving}
            onClick={() => change("completed", "Marked as done")}
          >
            Done
          </Button>
        )}
        <Button
          size="sm"
          variant="danger"
          aria-label={`Cancel ${b.customerName}'s appointment`}
          disabled={saving}
          onClick={() => setCancelling(true)}
        >
          Cancel
        </Button>
        {cancelling && (
          <ConfirmDialog
            title="Cancel this appointment?"
            action="Cancel appointment"
            onClose={() => setCancelling(false)}
            onConfirm={() => change("cancelled", "Appointment cancelled")}
          >
            {b.customerName}, {b.serviceName} on {formatDate(b.date)} at {formatTime(b.time)}. The customer will be
            refunded in full.
          </ConfirmDialog>
        )}
      </>
    );
  return null;
}
