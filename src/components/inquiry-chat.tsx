"use client";

import Link from "next/link";
import { ArrowLeft, CalendarCheck, Check, ChevronRight, Hourglass, MessageCircle, Phone, Send } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { inquiryState, type InquiryState, type Side } from "@/lib/actions";
import { getSlots } from "@/lib/availability";
import { formatDate, formatDuration, formatTime, lkr } from "@/lib/format";
import type { Booking, Gender, Inquiry } from "@/lib/types";
import { Payment } from "./booking/payment";
import type { ChatActions } from "./chat-actions";
import { useOwnerSalon } from "./owner/owner-shell";
import { SlotPicker, type SlotValue } from "./slot-picker";
import { toast } from "./toast";
import { Avatar, Button, ConfirmDialog, EmptyState, Field, FormError, inputClass, Modal } from "./ui";

/* The customer and the salon see the same conversation, each with their own next step. */

const GENDER: Record<Gender, string> = { female: "Female", male: "Male", private: "Gender not given" };

const TAG: Record<InquiryState, { salon: string; customer: string; look: string }> = {
  asked: { salon: "Needs your answer", customer: "Waiting for reply", look: "bg-amber-50 text-amber-800" },
  offered: { salon: "Waiting for payment", customer: "Pay to confirm", look: "bg-blush text-rose" },
  booked: { salon: "Booked", customer: "Booked", look: "bg-emerald-50 text-emerald-800" },
  expired: { salon: "Not paid in time", customer: "Offer ended", look: "bg-stone-100 text-stone-600" },
  cancelled: { salon: "Cancelled", customer: "Cancelled", look: "bg-stone-100 text-stone-600" },
  declined: { salon: "You said no", customer: "Not possible", look: "bg-stone-100 text-stone-600" },
};

const Tag = ({ state, side }: { state: InquiryState; side: Side }) => (
  <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${TAG[state].look}`}>
    {TAG[state][side]}
  </span>
);

const phoneLink = (phone: string) => `tel:${phone.replace(/[\s-]/g, "")}`;

interface ListProps {
  items: Inquiry[];
  bookings: Booking[];
  side: Side;
  href: (id: string) => string;
}

export function InquiryList({ items, bookings, side, href }: ListProps) {
  if (!items.length)
    return (
      <EmptyState icon={MessageCircle} title="No messages yet">
        {side === "salon"
          ? "When a customer sends an inquiry, you will see it here."
          : "When you send an inquiry to a salon, the reply comes here."}
      </EmptyState>
    );
  const latest = (q: Inquiry) => q.messages[q.messages.length - 1];
  return (
    <ul className="card divide-y divide-line overflow-hidden shadow-card">
      {[...items]
        .sort((a, b) => latest(b).at.localeCompare(latest(a).at))
        .map((q) => {
          const { state, booking } = inquiryState(q, bookings);
          const unread = side === "salon" ? q.unreadBySalon : q.unreadByCustomer;
          const name = side === "salon" ? q.customerName : `${q.staffName}, ${q.salonName}`;
          const { date, time } = booking ?? q;
          return (
            <li key={q.id}>
              <Link href={href(q.id)} className="flex items-center gap-4 p-4 transition-colors hover:bg-sand/50 sm:p-5">
                <Avatar name={side === "salon" ? q.customerName : q.staffName} className="size-12" />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className={unread ? "font-semibold" : "font-medium"}>{name}</span>
                    <Tag state={state} side={side} />
                    {unread && <span className="rounded-full bg-rose px-2 py-0.5 text-xs font-medium text-white">New</span>}
                  </span>
                  <span className="mt-1 block text-sm">
                    {q.serviceName}, {formatDate(date)}, {formatTime(time)}
                    {side === "salon" && <span className="text-muted"> with {q.staffName}</span>}
                  </span>
                  <span className={`mt-0.5 block truncate text-sm ${unread ? "text-ink" : "text-muted"}`}>
                    {latest(q).text}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted" />
              </Link>
            </li>
          );
        })}
    </ul>
  );
}

interface ChatProps {
  /** With the whole conversation */
  inquiry: Inquiry;
  bookings: Booking[];
  act: ChatActions;
  side: Side;
  back: string;
}

/** How often an open chat looks for new messages. */
const CHECK_EVERY = 5_000;

export function InquiryChat({ inquiry: q, bookings, act, side, back }: ChatProps) {
  const { state, booking } = inquiryState(q, bookings);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLLIElement>(null);
  const unread = side === "salon" ? q.unreadBySalon : q.unreadByCustomer;
  const count = q.messages.length;
  const { date, time } = booking ?? q;
  const other =
    side === "salon"
      ? { name: q.customerName, detail: GENDER[q.gender], phone: q.phone }
      : { name: q.staffName, detail: q.salonName, phone: q.salonPhone ?? "" };

  const read = useEffectEvent(() => act.read(q.id));
  useEffect(() => {
    if (unread) read();
  }, [unread, count]); // also when another message arrives before the first is marked
  const check = useEffectEvent(() => {
    if (document.visibilityState === "visible") act.check(q.id, count);
  });
  useEffect(() => {
    const timer = setInterval(() => check(), CHECK_EVERY);
    return () => clearInterval(timer);
  }, []);
  const shown = useRef(count);
  useEffect(() => {
    // Not on opening: the details at the top come first.
    if (shown.current !== count) end.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    shown.current = count;
  }, [count]);

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={back} className="inline-flex min-h-11 items-center gap-2 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> All messages
      </Link>
      <section className="card mt-2 p-5 shadow-card">
        <div className="flex items-center gap-4">
          <Avatar name={other.name} className="size-14 text-lg" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl leading-tight">{other.name}</h1>
            <p className="text-sm text-muted">{other.detail}</p>
          </div>
          {other.phone && (
            <a
              href={phoneLink(other.phone)}
              aria-label={`Call ${other.name}, ${other.phone}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:border-ink"
            >
              <Phone className="size-4" /> Call
            </a>
          )}
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm">
          <div>
            <dt className="text-muted">Day and time</dt>
            <dd className="mt-0.5 font-medium">
              {formatDate(date)}, {formatTime(time)}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Service</dt>
            <dd className="mt-0.5 font-medium">
              {q.serviceName}
              {side === "salon" && <span className="block font-normal text-muted">with {q.staffName}</span>}
            </dd>
          </div>
        </dl>
        <div className="mt-4">
          <Tag state={state} side={side} />
        </div>
      </section>

      <ul className="my-6 space-y-3" aria-label="Messages" aria-live="polite">
        {q.messages.map((m, i) => (
          <li
            key={i}
            ref={i === count - 1 ? end : undefined}
            className={
              m.from === "note"
                ? "mx-auto w-fit max-w-[90%] rounded-2xl bg-sand px-4 py-2 text-center text-sm text-muted"
                : `w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-3xl px-4.5 py-3 ${m.from === side ? "ml-auto rounded-br-md bg-ink text-white" : "rounded-bl-md border border-line bg-white"}`
            }
          >
            {m.from !== "note" && <span className="sr-only">{m.from === side ? "You" : other.name}: </span>}
            {m.text}
          </li>
        ))}
      </ul>

      {side === "salon" ? (
        <SalonStep key={state} inquiry={q} state={state} booking={booking} act={act} />
      ) : (
        <CustomerStep key={booking?.id} inquiry={q} state={state} booking={booking} act={act} />
      )}

      <form
        className="mt-4 flex items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!text.trim() || sending) return;
          setSending(true);
          const result = await act.send(q.id, text);
          setSending(false);
          // What was written stays in the box if it couldn't be sent.
          if (result.ok) setText((now) => (now === text ? "" : now));
          else toast(result.error, "error");
        }}
      >
        <textarea
          rows={1}
          maxLength={1000}
          aria-label="Write a message"
          placeholder="Write a message"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Phones keep Enter for a new line.
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || matchMedia("(pointer: coarse)").matches) return;
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }}
          className={`${inputClass} field-sizing-content max-h-40 min-h-12 rounded-3xl px-5 py-3`}
        />
        <Button type="submit" aria-label="Send message" disabled={!text.trim() || sending} className="size-12 px-0">
          <Send className="size-5" />
        </Button>
      </form>
    </div>
  );
}

type StepProps = { inquiry: Inquiry; state: InquiryState; booking?: Booking; act: ChatActions };

function CustomerStep({ inquiry: q, state, booking, act }: StepProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (state === "booked" && booking)
    return (
      <p className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-5 text-emerald-900">
        <CalendarCheck className="size-6 shrink-0" />
        <span>
          <span className="block font-medium">You are booked</span>
          <span className="text-sm">
            {formatDate(booking.date, true)}, {formatTime(booking.time)}
          </span>
        </span>
      </p>
    );
  if (state === "expired")
    return (
      <p className="rounded-2xl bg-sand p-5 text-sm">This offer has ended. Send a message to ask for a new time.</p>
    );
  if (state !== "offered" || !booking) return null;
  return (
    <section className="rounded-3xl bg-blush p-5">
      <h2 className="font-display text-xl">{q.staffName.split(" ")[0]} said yes</h2>
      <p className="mt-1 text-sm">
        {formatDate(booking.date, true)}, {formatTime(booking.time)}. {formatDuration(booking.duration)}.
      </p>
      <Button size="lg" className="mt-4 w-full" onClick={() => setOpen(true)}>
        Pay {lkr(booking.price + booking.fee)} and confirm
      </Button>
      <p className="mt-2 text-center text-sm text-ink/75">This time is kept for you for 24 hours.</p>
      {open && (
        <Modal title="Pay and confirm" onClose={() => !busy && setOpen(false)}>
          <Payment
            price={booking.price}
            busy={busy}
            onPay={async () => {
              setBusy(true);
              await new Promise((r) => setTimeout(r, 1400)); // stands in for the payment provider
              const result = await act.pay(booking.id);
              setBusy(false);
              // Not inside this form: it closes by itself when the salon has changed the offer.
              if (result.ok) toast("Paid. You are booked.");
              else toast(result.error, "error");
            }}
          />
        </Modal>
      )}
    </section>
  );
}

function SalonStep({ inquiry: q, state, booking, act }: StepProps) {
  const [saving, setSaving] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [refusing, setRefusing] = useState(false);
  const first = q.customerName.split(" ")[0];
  if (state === "booked")
    return (
      <p className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-5 font-medium text-emerald-900">
        <CalendarCheck className="size-6 shrink-0" /> Paid. It is in your calendar.
      </p>
    );
  if (state === "offered" && booking)
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-amber-50 p-5 text-amber-900">
        <Hourglass className="size-6 shrink-0" />
        <span className="min-w-40 flex-1">
          <span className="block font-medium">Waiting for {first} to pay</span>
          <span className="text-sm">
            {lkr(booking.price)}. The time is kept in your calendar for 24 hours.
          </span>
        </span>
        <Button
          variant="secondary"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            const result = await act.withdraw(q.id);
            setSaving(false);
            if (!result.ok) toast(result.error, "error");
          }}
        >
          Change
        </Button>
      </div>
    );
  return (
    <div className="grid grid-cols-[2fr_1fr] gap-3">
      <Button size="lg" onClick={() => setAccepting(true)}>
        <Check className="size-5" /> {state === "asked" ? "Accept" : "Accept now"}
      </Button>
      {state === "asked" && (
        <Button size="lg" variant="secondary" onClick={() => setRefusing(true)}>
          Say no
        </Button>
      )}
      {accepting && <AcceptForm inquiry={q} act={act} onClose={() => setAccepting(false)} />}
      {refusing && (
        <ConfirmDialog
          title={`Say no to ${first}?`}
          action="Say no"
          keep="Go back"
          onClose={() => setRefusing(false)}
          onConfirm={async () => {
            const result = await act.decline(q.id);
            if (!result.ok) toast(result.error, "error");
          }}
        >
          {first} will get a message that you can&apos;t do this one.
        </ConfirmDialog>
      )}
    </div>
  );
}

function AcceptForm({ inquiry: q, act, onClose }: { inquiry: Inquiry; act: ChatActions; onClose: () => void }) {
  const { salon, bookings, blocks } = useOwnerSalon();
  const diary = { bookings, blocks };
  const [price, setPrice] = useState(String(q.price));
  const [duration, setDuration] = useState(q.duration);
  const [slot, setSlot] = useState<SlotValue>({ date: q.date, time: q.time });
  const [changing, setChanging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const query = { salon, staffIds: [q.staffId], duration, diary, bySalon: true };
  const free = !!slot.time && getSlots({ ...query, date: slot.date }).some((s) => s.time === slot.time);
  const lengths = [...new Set([15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480, q.duration])].sort((a, b) => a - b);

  return (
    <Modal title="Accept" wide={changing} onClose={onClose}>
      <form
        noValidate
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!/^\d+$/.test(price)) return setError("Enter a price in whole rupees.");
          setSaving(true);
          setError("");
          const result = await act.accept(q.id, { ...slot, duration, price: Number(price) });
          setSaving(false);
          if (!result.ok) return setError(result.error);
          toast(`Sent to ${q.customerName.split(" ")[0]}. Waiting for payment.`);
          onClose();
        }}
      >
        <div className={`rounded-2xl p-4 ${free ? "bg-sand" : "bg-amber-50 text-amber-900"}`}>
          <div className="flex items-center justify-between gap-3">
            <p className="font-medium">
              {formatDate(slot.date)}
              {slot.time && `, ${formatTime(slot.time)}`}
            </p>
            {!changing && (
              <Button variant="secondary" size="sm" onClick={() => setChanging(true)}>
                Change time
              </Button>
            )}
          </div>
          {!free && <p className="mt-1 text-sm">{slot.time ? "This time is not free. Pick another time." : "Pick a time."}</p>}
        </div>
        {changing && (
          <SlotPicker salon={salon} staffIds={[q.staffId]} duration={duration} diary={diary} bySalon value={slot} onChange={setSlot} />
        )}
        <div className="grid grid-cols-2 gap-4">
          <Field label="Price (LKR)">
            <input
              type="number"
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="How long?">
            <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={inputClass}>
              {lengths.map((n) => (
                <option key={n} value={n}>
                  {formatDuration(n)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" className="w-full" disabled={!free || saving}>
          Accept and ask for payment
        </Button>
      </form>
    </Modal>
  );
}
