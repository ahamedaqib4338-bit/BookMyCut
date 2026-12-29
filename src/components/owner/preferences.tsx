"use client";

import { Hand, Zap } from "lucide-react";
import { updateSalon } from "@/lib/actions";
import type { BookingMode } from "@/lib/types";
import { PageTitle } from "../dashboard-shell";
import { toast } from "../toast";
import { useOwnerSalon } from "./owner-shell";

const MODES: { value: BookingMode; title: string; text: string; icon: typeof Zap }[] = [
  {
    value: "auto",
    title: "Automatic booking confirmation",
    text: "Customers can book an open time instantly. They can still choose to send a request instead.",
    icon: Zap,
  },
  {
    value: "manual",
    title: "Manual booking approval",
    text: "Every booking arrives as a pending request. The time is held until you accept or reject it.",
    icon: Hand,
  },
];

export function OwnerPreferences() {
  const { salon } = useOwnerSalon();
  return (
    <>
      <PageTitle title="Booking preferences">Changes apply to new bookings straight away.</PageTitle>
      <fieldset className="grid gap-5 md:grid-cols-2">
        <legend className="sr-only">Booking confirmation</legend>
        {MODES.map(({ value, title, text, icon: Icon }) => (
          <label
            key={value}
            className="card flex cursor-pointer flex-col p-6 shadow-card transition-colors hover:border-muted has-checked:border-rose has-checked:bg-blush/50 has-focus-visible:outline-2 has-focus-visible:outline-rose sm:p-8"
          >
            <span className="flex items-center justify-between">
              <Icon className="size-6 text-rose" />
              <input
                type="radio"
                name="mode"
                checked={salon.bookingMode === value}
                onChange={() => {
                  updateSalon(salon.id, { bookingMode: value });
                  toast(value === "auto" ? "Bookings now confirm automatically" : "You'll approve each new booking");
                }}
                className="size-5 accent-rose"
              />
            </span>
            <span className="mt-6 font-display text-2xl">{title}</span>
            <span className="mt-2 text-sm leading-relaxed text-muted">{text}</span>
          </label>
        ))}
      </fieldset>
    </>
  );
}
