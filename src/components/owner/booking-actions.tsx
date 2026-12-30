"use client";

import { useState } from "react";
import { hasStarted, setBookingStatus } from "@/lib/actions";
import { formatDate, formatTime } from "@/lib/format";
import type { Booking } from "@/lib/types";
import { toast } from "../toast";
import { Button, ConfirmDialog } from "../ui";

export function BookingActions({ booking: b }: { booking: Booking }) {
  const [cancelling, setCancelling] = useState(false);
  if (b.status === "confirmed")
    return (
      <>
        {hasStarted(b) && (
          <Button
            size="sm"
            variant="soft"
            aria-label={`Mark ${b.customerName}'s appointment as completed`}
            onClick={() => {
              setBookingStatus(b.id, "completed");
              toast("Marked as done");
            }}
          >
            Done
          </Button>
        )}
        <Button
          size="sm"
          variant="danger"
          aria-label={`Cancel ${b.customerName}'s appointment`}
          onClick={() => setCancelling(true)}
        >
          Cancel
        </Button>
        {cancelling && (
          <ConfirmDialog
            title="Cancel this appointment?"
            action="Cancel appointment"
            onClose={() => setCancelling(false)}
            onConfirm={() => {
              setBookingStatus(b.id, "cancelled");
              toast("Appointment cancelled");
            }}
          >
            {b.customerName}, {b.serviceName} on {formatDate(b.date)} at {formatTime(b.time)}. The customer will be
            refunded in full.
          </ConfirmDialog>
        )}
      </>
    );
  return null;
}
