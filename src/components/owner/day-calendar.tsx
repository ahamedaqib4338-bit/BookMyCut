"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Coffee, Lock, MessageCircle, Phone, Plus, Scissors } from "lucide-react";
import { useEffect, useState } from "react";
import { isUpcoming, lastBookableDay, type Result } from "@/lib/actions";
import { busyTimes, firstOnline, overlapping, shiftOn, SLOT_STEP, type Busy } from "@/lib/availability";
import { addDays, formatDate, formatTime, lkr, nowMinutes, todayKey, toTime } from "@/lib/format";
import { useDb } from "@/lib/store";
import type { Booking, Staff } from "@/lib/types";
import { toast } from "../toast";
import { Button, EmptyState, Field, inputClass, Modal } from "../ui";
import { BookingActions } from "./booking-actions";
import { useOwnerSalon } from "./owner-shell";

/*
 * The barber's main screen: one person, one day. Tapping an empty time fills it straight away, so a
 * phone call takes one tap. Names and changes come after, and are optional.
 */

const LAST_PERSON = "salonconnect-calendar";
const readPerson = () => {
  try {
    return localStorage.getItem(LAST_PERSON) ?? "";
  } catch {
    return "";
  }
};

const clock = (minutes: number) => formatTime(toTime(Math.min(minutes, 24 * 60 - 1)));

/** Redraws as the day moves on, so "Now" and walk-in times stay right. */
function useNow() {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 20_000);
    return () => clearInterval(timer);
  }, []);
  return nowMinutes();
}

export function DayCalendar() {
  const { salon, act, ...diary } = useOwnerSalon();
  const now = useNow();
  const today = todayKey();
  const [picked, setPicked] = useState(today);
  const [personId, setPersonId] = useState(readPerson);
  const [openId, setOpenId] = useState("");
  const [closing, setClosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toCall, setToCall] = useState<Booking[]>([]);

  const person = salon.staff.find((s) => s.id === personId) ?? salon.staff[0];
  if (!person)
    return (
      <EmptyState icon={Scissors} title="Add your first barber or stylist">
        Go to Staff and add a person. Their calendar will open here.
      </EmptyState>
    );

  const date = picked;
  const isToday = date === today;
  const past = date < today;
  const busy = busyTimes(diary, salon.id, person.id, date);
  const shift = shiftOn(salon, person.id, date);
  const online = isToday ? firstOnline(salon, now) : 0;
  const closed = busy.find((x) => x.block?.kind === "closed" && (isToday ? x.start <= now && x.end > now : true));
  const open = busy.find((x) => x.id === openId);

  const free: number[] = [];
  if (shift && !past)
    for (let t = shift.open; t + SLOT_STEP <= shift.end; t += SLOT_STEP)
      if (t >= shift.start && (!isToday || t + SLOT_STEP > now) && !overlapping(busy, t, t + SLOT_STEP)) free.push(t);
  const rows = [...busy.map((item) => ({ at: item.start, item })), ...free.map((at) => ({ at, item: undefined }))].sort(
    (a, b) => a.at - b.at,
  );

  /** One at a time, so a double tap doesn't add twice. */
  const once = async <T,>(work: () => Promise<Result<T>>, then: (value: T) => void) => {
    if (saving) return;
    setSaving(true);
    const result = await work();
    setSaving(false);
    if (result.ok) then(result.value);
    else toast(result.error, "error");
  };
  const undo = async (id: string) => {
    const result = await act.remove(id);
    if (!result.ok) toast(result.error, "error");
  };
  const added = (text: string) => (id: string) => toast(text, "ok", { label: "Undo", run: () => undo(id) });

  return (
    <div className="mx-auto max-w-2xl">
      {salon.staff.length > 1 && (
        <div className="mb-4 flex gap-2 overflow-x-auto p-0.5" role="group" aria-label="Whose calendar">
          {salon.staff.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === person.id}
              onClick={() => {
                setPersonId(s.id);
                try {
                  localStorage.setItem(LAST_PERSON, s.id);
                } catch {
                  // Storage blocked: it just won't be remembered.
                }
              }}
              className="min-h-11 shrink-0 rounded-full border border-line bg-white px-5 text-sm font-medium transition-colors aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
            >
              {s.name.split(" ")[0]}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Day before"
          onClick={() => setPicked(addDays(date, -1))}
          className="flex size-14 items-center justify-center rounded-full border border-line bg-white hover:border-ink"
        >
          <ChevronLeft className="size-7" />
        </button>
        <div className="text-center" aria-live="polite">
          <h1 className="font-display text-2xl leading-tight sm:text-3xl">
            {isToday ? "Today" : date === addDays(today, 1) ? "Tomorrow" : formatDate(date).split(",")[0]}
          </h1>
          <p className="text-sm text-muted">{formatDate(date)}</p>
          {!isToday && (
            <button
              type="button"
              onClick={() => setPicked(today)}
              className="min-h-9 px-3 text-sm font-medium text-rose underline underline-offset-4"
            >
              Back to today
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label="Next day"
          disabled={date >= lastBookableDay()}
          onClick={() => setPicked(addDays(date, 1))}
          className="flex size-14 items-center justify-center rounded-full border border-line bg-white hover:border-ink disabled:opacity-30"
        >
          <ChevronRight className="size-7" />
        </button>
      </div>

      {!past && shift && (
        <div className="mt-5">
          {closed ? (
            <div className="flex items-center justify-between gap-3 rounded-3xl bg-ink p-5 text-white">
              <p>
                <span className="block font-display text-xl">Closed</span>
                <span className="text-sm text-white/80">
                  {closed.end >= shift.end ? "For the rest of the day" : `Until ${clock(closed.end)}`}
                </span>
              </p>
              <Button
                variant="secondary"
                size="lg"
                disabled={saving}
                onClick={() => once(() => act.reopen(closed.block!), () => toast("You are open again"))}
              >
                {isToday ? "I'm back" : "Open this day"}
              </Button>
            </div>
          ) : (
            <div className={`grid gap-3 ${isToday ? "grid-cols-2" : ""}`}>
              {isToday && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => once(() => act.walkIn(person.id), added("Walk-in added"))}
                  className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-3xl bg-rose text-lg font-semibold text-white transition-colors hover:bg-ink"
                >
                  <Scissors className="size-6" /> Walk-in now
                </button>
              )}
              <button
                type="button"
                onClick={() => setClosing(true)}
                className={`flex items-center justify-center gap-1 rounded-3xl border border-line bg-white font-semibold transition-colors hover:border-ink ${isToday ? "min-h-20 flex-col text-lg" : "min-h-14 gap-2"}`}
              >
                <Lock className={isToday ? "size-6" : "size-5"} /> {isToday ? "Busy / Close" : "Close this day"}
              </button>
            </div>
          )}
        </div>
      )}

      {!shift && !busy.length ? (
        <div className="mt-6">
          <EmptyState icon={Coffee} title="Day off">
            {person.name.split(" ")[0]} does not work on this day.
          </EmptyState>
        </div>
      ) : (
        <ol className="card mt-5 divide-y divide-line overflow-hidden shadow-card">
          {!rows.length && (
            <li className="p-8 text-center text-muted">{past ? "Nothing on this day." : "No more times today."}</li>
          )}
          {rows.map(({ at, item }) =>
            item ? (
              <BusyRow
                key={item.id}
                item={item}
                state={!isToday ? (past ? "past" : "") : item.end <= now ? "past" : item.start <= now ? "now" : ""}
                onOpen={() => setOpenId(item.id)}
              />
            ) : (
              <li key={at}>
                <button
                  type="button"
                  aria-label={`Fill ${clock(at)} with a phone booking`}
                  onClick={() => once(() => act.fill(person.id, date, toTime(at)), added(`${clock(at)} is filled`))}
                  className="group flex min-h-16 w-full items-center gap-4 px-4 text-left transition-colors hover:bg-sand/60 active:bg-petal sm:px-5"
                >
                  <span className="w-20 shrink-0 font-semibold tabular-nums">{clock(at)}</span>
                  <span className="flex-1 text-muted">
                    Free
                    {isToday && at < online && <span className="block text-xs">Kept for walk-ins</span>}
                  </span>
                  <span className="flex size-9 items-center justify-center rounded-full border border-line text-muted group-hover:border-rose group-hover:text-rose">
                    <Plus className="size-5" />
                  </span>
                </button>
              </li>
            ),
          )}
        </ol>
      )}
      {free.length > 0 && <p className="mt-3 text-center text-sm text-muted">Tap a free time when someone calls to book.</p>}

      {open && <Details item={open} past={past} onClose={() => setOpenId("")} />}
      {closing && (
        <CloseDialog
          person={person}
          team={salon.staff}
          wholeDay={!isToday}
          onClose={() => setClosing(false)}
          onPick={(staffIds, minutes) => {
            setClosing(false);
            once(
              () => act.close(staffIds, date, minutes),
              (hit) => (hit.length ? setToCall(hit) : toast("Closed. No one can book this time.")),
            );
          }}
        />
      )}
      {toCall.length > 0 && (
        <Modal title="Call these customers" onClose={() => setToCall([])}>
          <p className="-mt-2 mb-4 text-muted">They are booked while you are closed. Their bookings are not cancelled.</p>
          <ul className="divide-y divide-line">
            {toCall.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 py-3">
                <span>
                  <span className="block font-medium">{b.customerName}</span>
                  <span className="text-sm text-muted">
                    {formatTime(b.time)}, {b.staffName}
                  </span>
                </span>
                <CallButton booking={b} />
              </li>
            ))}
          </ul>
          <Button size="lg" className="mt-5 w-full" onClick={() => setToCall([])}>
            Done
          </Button>
        </Modal>
      )}
    </div>
  );
}

const describe = ({ booking, block }: Busy): { title: string; note: string; look: string } => {
  if (booking)
    return booking.status === "pending"
      ? { title: booking.customerName, note: `${booking.serviceName}, waiting for payment`, look: "bg-amber-50" }
      : { title: booking.customerName, note: `${booking.serviceName}, online`, look: "bg-emerald-50" };
  if (block.kind === "closed") return { title: "Closed", note: "No one can book", look: "bg-stone-200/70" };
  const kind = block.kind === "walkin" ? "Walk-in" : "Phone booking";
  return { title: block.name || kind, note: block.name ? kind : "", look: "bg-blush/70" };
};

function BusyRow({ item, state, onOpen }: { item: Busy; state: "past" | "now" | ""; onOpen: () => void }) {
  const { title, note, look } = describe(item);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={`flex min-h-16 w-full items-center gap-4 px-4 py-2.5 text-left transition-[filter] hover:brightness-95 sm:px-5 ${look} ${state === "past" ? "opacity-60" : ""}`}
      >
        <span className="w-20 shrink-0 tabular-nums">
          <span className="block font-semibold">{clock(item.start)}</span>
          <span className="block text-xs text-muted">to {clock(item.end)}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{title}</span>
          {note && <span className="block truncate text-sm text-muted">{note}</span>}
        </span>
        {state === "now" && <span className="rounded-full bg-rose px-2.5 py-1 text-xs font-semibold text-white">Now</span>}
        <ChevronRight className="size-5 shrink-0 text-muted" />
      </button>
    </li>
  );
}

function CallButton({ booking }: { booking: Booking }) {
  const { customers } = useDb();
  const phone = booking.phone || customers.find((c) => c.id === booking.customerId)?.phone;
  return phone ? (
    <a
      href={`tel:${phone.replace(/[\s-]/g, "")}`}
      aria-label={`Call ${booking.customerName}, ${phone}`}
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-medium hover:border-ink"
    >
      <Phone className="size-4" /> {phone}
    </a>
  ) : null;
}

function Details({ item, past, onClose }: { item: Busy; past: boolean; onClose: () => void }) {
  const { booking, block } = item;
  const { inquiries, base, act } = useOwnerSalon();
  const [saving, setSaving] = useState(false);
  const { title, note } = describe(item);
  const inquiry = booking && inquiries.find((q) => q.bookingId === booking.id);
  const [name, setName] = useState(block?.name ?? "");
  const run = async (work: () => Promise<Result>, text: string, close = true) => {
    setSaving(true);
    const result = await work();
    setSaving(false);
    toast(result.ok ? text : result.error, result.ok ? "ok" : "error");
    if (result.ok && close) onClose();
  };
  const saveName = async () => {
    if (!block || name.trim() === block.name) return;
    const result = await act.rename(block.id, name.trim());
    if (!result.ok) toast(result.error, "error");
  };
  const longer = !past && (block ? block.kind !== "closed" : booking!.status === "confirmed") && (
    <Button
      size="lg"
      variant="secondary"
      className="w-full"
      disabled={saving}
      onClick={() => run(() => act.longer(item), `Now ends at ${clock(item.end + SLOT_STEP)}`, false)}
    >
      <Plus className="size-5" /> 30 more minutes
    </Button>
  );
  return (
    <Modal
      title={title}
      onClose={() => {
        saveName();
        onClose();
      }}
    >
      <p className="-mt-3 text-muted">
        {clock(item.start)} to {clock(item.end)}
        {note && `. ${note}`}
        {booking && `. ${lkr(booking.price)}`}
      </p>
      <div className="mt-5 space-y-3">
        {booking && (
          <>
            <div className="flex flex-wrap gap-2">
              <CallButton booking={booking} />
              {inquiry && (
                <Link
                  href={`${base}/messages/${inquiry.id}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-5 text-sm font-medium hover:border-ink"
                >
                  <MessageCircle className="size-4" /> Messages
                </Link>
              )}
            </div>
            {longer}
            {(isUpcoming(booking) || booking.status === "confirmed") && (
              <div className="flex flex-wrap gap-2 pt-1">
                <BookingActions booking={booking} />
              </div>
            )}
          </>
        )}
        {block && block.kind !== "closed" && (
          <>
            <Field label="Name (you can leave this empty)">
              <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </Field>
            {longer}
            <div className="grid grid-cols-2 gap-3">
              <Button
                size="lg"
                variant="danger"
                disabled={saving}
                onClick={() => run(() => act.remove(block.id), "This time is free again")}
              >
                Remove
              </Button>
              <Button
                size="lg"
                onClick={() => {
                  saveName();
                  onClose();
                }}
              >
                Done
              </Button>
            </div>
          </>
        )}
        {block?.kind === "closed" && (
          <Button
            size="lg"
            className="w-full"
            disabled={saving}
            onClick={() => run(() => act.reopen(block), "You are open again")}
          >
            Open this time again
          </Button>
        )}
      </div>
    </Modal>
  );
}

const TIMES: { label: string; minutes: number | null }[] = [
  { label: "30 minutes", minutes: 30 },
  { label: "1 hour", minutes: 60 },
  { label: "2 hours", minutes: 120 },
  { label: "Rest of today", minutes: null },
];

function CloseDialog({
  person,
  team,
  wholeDay,
  onPick,
  onClose,
}: {
  person: Staff;
  team: Staff[];
  wholeDay: boolean;
  onPick: (staffIds: string[], minutes: number | null) => void;
  onClose: () => void;
}) {
  const [everyone, setEveryone] = useState(false);
  const ids = everyone ? team.map((s) => s.id) : [person.id];
  return (
    <Modal title={wholeDay ? "Close this day?" : "Close for how long?"} onClose={onClose}>
      {team.length > 1 && (
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-sand p-1" role="group" aria-label="Who is closed">
          {[false, true].map((all) => (
            <button
              key={String(all)}
              type="button"
              aria-pressed={everyone === all}
              onClick={() => setEveryone(all)}
              className="min-h-11 rounded-full text-sm font-medium text-muted aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow-card"
            >
              {all ? "Whole shop" : `Only ${person.name.split(" ")[0]}`}
            </button>
          ))}
        </div>
      )}
      {wholeDay ? (
        <Button size="lg" className="w-full" onClick={() => onPick(ids, null)}>
          Close all day
        </Button>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {TIMES.map((t) => (
            <Button key={t.label} size="lg" variant="secondary" className="h-16" onClick={() => onPick(ids, t.minutes)}>
              {t.label}
            </Button>
          ))}
        </div>
      )}
    </Modal>
  );
}
