"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { PageTitle } from "../dashboard-shell";
import { toast } from "../toast";
import { useSave } from "../use-save";
import { useSavedSalon } from "./owner-shell";

/** Worked example at 10:10, when the 10:00 slot is running. */
const CHOICES = [
  { slots: 1, first: "10:30", kept: "Keep no time for walk-ins" },
  { slots: 2, first: "11:00", kept: "Keep the next 30 minutes for walk-ins" },
  { slots: 3, first: "11:30", kept: "Keep the next 1 hour for walk-ins" },
  { slots: 4, first: "12:00", kept: "Keep the next 1 hour 30 minutes for walk-ins" },
];

export function OwnerPreferences() {
  const { salon } = useSavedSalon();
  const { busy, save } = useSave();
  const [chosen, setChosen] = useState(salon.leadSlots);
  const choose = async (slots: number) => {
    setChosen(slots);
    const request = createClient().from("salons").update({ lead_slots: slots }).eq("id", salon.dbId);
    const error = await save(request, "Saved");
    if (!error) return;
    setChosen(chosen);
    toast(error, "error");
  };
  return (
    <>
      <PageTitle title="Settings" />
      <fieldset disabled={busy} className="max-w-2xl">
        <legend className="font-display text-2xl">Time for walk-in customers</legend>
        <p className="mb-5 mt-1 text-muted">Online customers can&apos;t book these times. You can still fill them yourself.</p>
        <div className="space-y-3">
          {CHOICES.map(({ slots, first, kept }) => (
            <label
              key={slots}
              className="card flex cursor-pointer items-center gap-4 p-5 transition-colors hover:border-muted has-checked:border-rose has-checked:bg-blush/50 has-focus-visible:outline-2 has-focus-visible:outline-rose"
            >
              <input
                type="radio"
                name="lead"
                checked={chosen === slots}
                onChange={() => choose(slots)}
                className="size-5 accent-rose"
              />
              <span>
                <span className="block font-medium">{kept}</span>
                <span className="text-sm text-muted">At 10:10, the first online time is {first}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
