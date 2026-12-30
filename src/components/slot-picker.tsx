"use client";

import { CalendarX, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { lastBookableDay } from "@/lib/actions";
import { getSlots, type Diary } from "@/lib/availability";
import { agreedHere } from "@/lib/bookings";
import { loadBusy } from "@/lib/busy";
import { formatDate, formatTime, fromKey, todayKey, toKey } from "@/lib/format";
import { useDb } from "@/lib/store";
import type { Block, PublicSalon } from "@/lib/types";
import { Button } from "./ui";

const PARTS = [
  { label: "Morning", test: (t: string) => t < "12:00" },
  { label: "Afternoon", test: (t: string) => t >= "12:00" && t < "17:00" },
  { label: "Evening", test: (t: string) => t >= "17:00" },
];

export interface SlotValue {
  date: string;
  time: string;
}

interface PickerProps {
  salon: PublicSalon;
  staffIds: string[];
  duration: number;
  /** What is already taken */
  diary: Diary;
  ignoreId?: string;
  /** The salon is choosing, so times kept for walk-ins show too */
  bySalon?: boolean;
  value: SlotValue;
  onChange: (v: SlotValue) => void;
}

/** For customers: asks the database what is taken each time it opens. */
export function LiveSlotPicker(props: Omit<PickerProps, "diary" | "bySalon">) {
  const { bookings } = useDb();
  const id = props.salon.id;
  const [busy, setBusy] = useState<Block[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(
    () =>
      loadBusy(id).then((taken) => {
        setBusy(taken);
        setFailed(!taken);
      }),
    [id],
  );
  useEffect(() => {
    load();
  }, [load]);
  if (busy) return <SlotPicker {...props} diary={{ bookings: agreedHere(bookings), blocks: busy }} />;
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-4 rounded-2xl bg-sand/60 p-6 text-center text-sm text-muted" role="status">
      {failed ? "We couldn't load the free times. Check your connection." : "Loading free times"}
      {failed && (
        <Button size="sm" variant="secondary" onClick={load}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Month calendar plus open times. `time` is empty until a slot is picked. */
export function SlotPicker({
  salon,
  staffIds,
  duration,
  diary,
  ignoreId,
  bySalon,
  value,
  onChange,
}: PickerProps) {
  const today = todayKey();
  const last = lastBookableDay();
  const [month, setMonth] = useState((value.date || today).slice(0, 7));

  const [year, monthNo] = month.split("-").map(Number);
  const first = new Date(year, monthNo - 1, 1);
  const lead = (first.getDay() + 6) % 7; // weeks start on Monday
  const shift = (n: number) => setMonth(toKey(new Date(year, monthNo - 1 + n, 1)).slice(0, 7));

  const query = { salon, staffIds, duration, diary, ignoreId, bySalon };
  const days = Array.from({ length: new Date(year, monthNo, 0).getDate() }, (_, i) => {
    const date = `${month}-${String(i + 1).padStart(2, "0")}`;
    return { date, slots: date < today || date > last ? [] : getSlots({ ...query, date }) };
  });

  const slots = value.date ? getSlots({ ...query, date: value.date }) : [];
  const navClass = "rounded-full p-2.5 hover:bg-sand disabled:pointer-events-none disabled:opacity-30";

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div>
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            className={navClass}
            aria-label="Previous month"
            disabled={month <= today.slice(0, 7)}
            onClick={() => shift(-1)}
          >
            <ChevronLeft className="size-5" />
          </button>
          <p className="font-display text-xl" aria-live="polite">
            {first.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
          </p>
          <button
            type="button"
            className={navClass}
            aria-label="Next month"
            disabled={month >= last.slice(0, 7)}
            onClick={() => shift(1)}
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
            <span key={d} className="py-2 text-xs text-muted">
              {d}
            </span>
          ))}
          {days.map(({ date, slots: open }, i) => (
            <button
              key={date}
              type="button"
              style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
              disabled={!open.length}
              aria-pressed={value.date === date}
              aria-label={`${formatDate(date, true)}, ${open.length ? `${open.length} times open` : "unavailable"}`}
              onClick={() => onChange({ date, time: "" })}
              className={`aspect-square rounded-full text-sm tabular-nums transition-colors enabled:bg-blush/60 enabled:font-medium enabled:hover:bg-petal disabled:text-muted/45 aria-pressed:!bg-ink aria-pressed:text-white ${date === today ? "ring-1 ring-rose" : ""}`}
            >
              {fromKey(date).getDate()}
            </button>
          ))}
        </div>
      </div>

      <div aria-live="polite">
        {!value.date ? (
          <p className="flex h-full min-h-32 items-center justify-center rounded-2xl bg-sand/60 p-6 text-center text-sm text-muted">
            Choose a highlighted day to see open times.
          </p>
        ) : !slots.length ? (
          <p className="flex h-full min-h-32 flex-col items-center justify-center gap-2 rounded-2xl bg-sand/60 p-6 text-center text-sm text-muted">
            <CalendarX className="size-5" /> No times left on this day.
          </p>
        ) : (
          <>
            <p className="mb-4 font-medium">{formatDate(value.date, true)}</p>
            {PARTS.map(({ label, test }) => {
              const group = slots.filter((s) => test(s.time));
              return group.length ? (
                <div key={label} className="mb-5">
                  <p className="mb-2 text-sm text-muted">{label}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {group.map((s) => (
                      <button
                        key={s.time}
                        type="button"
                        aria-pressed={value.time === s.time}
                        onClick={() => onChange({ date: value.date, time: s.time })}
                        className="min-h-11 rounded-xl border border-line bg-white text-sm tabular-nums transition-colors hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
                      >
                        {formatTime(s.time)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null;
            })}
          </>
        )}
      </div>
    </div>
  );
}
