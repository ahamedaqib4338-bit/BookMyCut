"use client";

import Link from "next/link";
import { CalendarHeart, CalendarPlus, History, MessageCircle, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CITIES } from "@/data/categories";
import { isUpcoming, updateCustomer } from "@/lib/actions";
import { bookingRef } from "@/lib/bookings";
import { busyIdOf } from "@/lib/busy";
import { formatDate, formatTime, isPhone, lkr } from "@/lib/format";
import { useCurrentCustomer } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";
import type { Booking, Customer, Inquiry, PublicSalon } from "@/lib/types";
import type { Viewer } from "@/lib/viewer";
import { liveChat } from "./chat-actions";
import { AccountSettings } from "./customer-account";
import { InquiryChat, InquiryList } from "./inquiry-chat";
import { Photo } from "./photo";
import { WithViewer } from "./session-sync";
import { LiveSlotPicker, type SlotValue } from "./slot-picker";
import { toast } from "./toast";
import {
  Avatar,
  Button,
  ButtonLink,
  ConfirmDialog,
  EmptyState,
  Field,
  FormError,
  inputClass,
  Modal,
  StatusBadge,
  Tabs,
  type Errors,
} from "./ui";
import { useFresh } from "./use-fresh";
import { useSave } from "./use-save";

interface ConversationProps {
  /** With the whole conversation. Missing if there is none at this address. */
  inquiry?: Inquiry;
  bookings: Booking[];
}

export const CustomerChat = ({ viewer, ...props }: ConversationProps & { viewer: Viewer }) => (
  <WithViewer viewer={viewer}>
    <Chat {...props} />
  </WithViewer>
);

function Chat({ inquiry, bookings }: ConversationProps) {
  useFresh();
  const router = useRouter();
  return (
    <div className="wrap py-6 lg:py-10">
      {inquiry ? (
        <InquiryChat
          inquiry={inquiry}
          bookings={bookings}
          act={liveChat(router.refresh)}
          side="customer"
          back="/account?view=messages"
        />
      ) : (
        <EmptyState icon={MessageCircle} title="Message not found" action={<ButtonLink href="/account?view=messages">All messages</ButtonLink>} />
      )}
    </div>
  );
}

interface DashboardProps {
  bookings: Booking[];
  /** Each with only its latest message */
  inquiries: Inquiry[];
  /** The live salons those bookings are at */
  salons: PublicSalon[];
  /** Open on the messages tab */
  messages: boolean;
}

export const CustomerDashboard = ({ viewer, ...props }: DashboardProps & { viewer: Viewer }) => (
  <WithViewer viewer={viewer}>
    {viewer.suspended && (
      <p className="wrap mt-8">
        <span className="block rounded-2xl bg-amber-50 px-5 py-4 text-sm text-amber-900">
          This account is suspended, so it can&apos;t make new bookings. Contact the SalonConnect team.
        </span>
      </p>
    )}
    <Dashboard {...props} />
  </WithViewer>
);

const PAYMENT_NOTE: Record<Booking["status"], string> = {
  pending: "authorised",
  confirmed: "paid",
  completed: "paid",
  cancelled: "refunded",
  rejected: "released",
};

function Dashboard({ bookings, inquiries, salons, messages }: DashboardProps) {
  useFresh();
  const { save } = useSave();
  const customer = useCurrentCustomer();
  const [tab, setTab] = useState<"upcoming" | "messages" | "past">(messages ? "messages" : "upcoming");
  const [editing, setEditing] = useState(false);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [moving, setMoving] = useState<Booking | null>(null);
  if (!customer) return null;

  // Unpaid offers live in Messages until they are booked.
  const mine = bookings.filter((b) => b.status !== "pending");
  const unread = inquiries.filter((q) => q.unreadByCustomer).length;
  const when = (b: Booking) => b.date + b.time;
  const upcoming = mine.filter(isUpcoming).sort((a, b) => when(a).localeCompare(when(b)));
  const past = mine.filter((b) => !isUpcoming(b)).sort((a, b) => when(b).localeCompare(when(a)));
  const salonOf = (b: Booking) => salons.find((s) => s.id === b.salonId);
  const movingSalon = moving && salonOf(moving);
  const list = tab === "upcoming" ? upcoming : past;

  return (
    <div className="wrap grid gap-10 py-10 lg:grid-cols-[19rem_1fr] lg:py-14">
      <aside className="card p-6 shadow-card lg:self-start">
        <Avatar name={customer.name} className="size-16 text-xl" />
        <h2 className="mt-4 font-display text-2xl">{customer.name}</h2>
        <dl className="mt-4 space-y-3 text-sm">
          {[
            ["Email", customer.email],
            ["Mobile", customer.phone],
            ["City", customer.city],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-muted">{k}</dt>
              <dd className="break-words">{v}</dd>
            </div>
          ))}
        </dl>
        <Button variant="secondary" size="sm" className="mt-6" onClick={() => setEditing(true)}>
          <Pencil className="size-3.5" /> Edit profile
        </Button>
        <AccountSettings customer={customer} />
      </aside>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-4xl">My bookings</h1>
          <ButtonLink href="/salons" size="sm">
            <CalendarPlus className="size-4" /> New booking
          </ButtonLink>
        </div>
        <div className="mb-6 mt-5">
          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { value: "upcoming", label: "Upcoming", count: upcoming.length },
              { value: "messages", label: "Messages", count: inquiries.length },
              { value: "past", label: "Previous", count: past.length },
            ]}
          />
        </div>
        {unread > 0 && tab !== "messages" && (
          <button
            type="button"
            onClick={() => setTab("messages")}
            className="mb-5 flex min-h-14 w-full items-center gap-3 rounded-2xl bg-blush px-5 text-left font-medium text-rose hover:bg-petal"
          >
            <MessageCircle className="size-5" /> {unread} new {unread === 1 ? "message" : "messages"}
          </button>
        )}
        {tab === "messages" ? (
          <InquiryList items={inquiries} bookings={bookings} side="customer" href={(id) => `/account/messages/${id}`} />
        ) : list.length ? (
          <ul className="space-y-4">
            {list.map((b) => (
              <BookingRow
                key={b.id}
                booking={b}
                inquiry={inquiries.find((q) => q.bookingId === b.id)}
                salon={salonOf(b)}
                onCancel={() => setCancelling(b)}
                onReschedule={() => setMoving(b)}
              />
            ))}
          </ul>
        ) : tab === "upcoming" ? (
          <EmptyState
            icon={CalendarHeart}
            title="Nothing booked yet"
            action={<ButtonLink href="/salons">Find a Salon</ButtonLink>}
          >
            Your next appointments will appear here.
          </EmptyState>
        ) : (
          <EmptyState icon={History} title="No previous appointments">
            Completed and cancelled visits will be kept here.
          </EmptyState>
        )}
      </div>

      {editing && <ProfileForm customer={customer} onClose={() => setEditing(false)} />}
      {moving && movingSalon && <Reschedule booking={moving} salon={movingSalon} onClose={() => setMoving(null)} />}
      {cancelling && (
        <ConfirmDialog
          title="Cancel this appointment?"
          action="Cancel appointment"
          onClose={() => setCancelling(null)}
          onConfirm={async () => {
            // The start time may have passed while this page was open.
            if (!isUpcoming(cancelling)) return toast("This appointment has already started", "error");
            const error = await save(
              createClient().rpc("set_booking_status", { p_booking: cancelling.id, p_status: "cancelled" }),
              "Appointment cancelled",
            );
            if (error) toast(error, "error");
          }}
        >
          {cancelling.serviceName} at {cancelling.salonName}, {formatDate(cancelling.date)} at{" "}
          {formatTime(cancelling.time)}. Your simulated payment will be refunded in full.
        </ConfirmDialog>
      )}
    </div>
  );
}

function BookingRow({
  booking: b,
  inquiry,
  salon,
  onCancel,
  onReschedule,
}: {
  booking: Booking;
  /** Where it was agreed, if it wasn't booked at once */
  inquiry?: Inquiry;
  /** Missing if the salon is no longer live. */
  salon?: PublicSalon;
  onCancel: () => void;
  onReschedule: () => void;
}) {
  const upcoming = isUpcoming(b);
  const canMove = salon?.staff.some((s) => s.id === b.staffId);
  const canRebook = salon?.services.some((s) => s.id === b.serviceId);
  return (
    <li className="card flex flex-col gap-5 p-5 sm:flex-row">
      <div className="relative h-32 shrink-0 overflow-hidden rounded-2xl bg-sand sm:h-auto sm:min-h-32 sm:w-36">
        <Photo src={salon?.cover ?? ""} alt="" sizes="(max-width: 640px) 100vw, 144px" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-xl">{b.serviceName}</h3>
            <p className="text-sm text-muted">
              <Link href={`/salons/${b.salonId}`} className="underline-offset-4 hover:text-rose hover:underline">
                {b.salonName}
              </Link>{" "}
              with {b.staffName}
            </p>
          </div>
          <StatusBadge status={b.status} />
        </div>
        <p className="mt-3 font-medium">
          {formatDate(b.date, true)}, {formatTime(b.time)}
        </p>
        <p className="mt-1 text-sm text-muted">
          {lkr(b.price + b.fee)} {PAYMENT_NOTE[b.status]}, ref {bookingRef(b)}
        </p>
        <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
          {upcoming && b.type === "instant" && canMove && (
            <Button variant="secondary" size="sm" onClick={onReschedule}>
              Reschedule
            </Button>
          )}
          {inquiry && (
            <ButtonLink href={`/account/messages/${inquiry.id}`} variant="secondary" size="sm">
              <MessageCircle className="size-4" /> Messages
            </ButtonLink>
          )}
          {upcoming && (
            <Button variant="danger" size="sm" onClick={onCancel}>
              Cancel
            </Button>
          )}
          {!upcoming && canRebook && (
            <ButtonLink href={`/salons/${b.salonId}/book?service=${b.serviceId}`} variant="soft" size="sm">
              Book again
            </ButtonLink>
          )}
        </div>
      </div>
    </li>
  );
}

function Reschedule({ booking, salon, onClose }: { booking: Booking; salon: PublicSalon; onClose: () => void }) {
  const [slot, setSlot] = useState<SlotValue>({ date: "", time: "" });
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);
  const { busy, save } = useSave();
  return (
    <Modal title="Choose a new time" wide onClose={onClose}>
      <p className="-mt-3 mb-6 text-sm text-muted">
        {booking.serviceName} with {booking.staffName}, currently {formatDate(booking.date)} at{" "}
        {formatTime(booking.time)}.
      </p>
      <LiveSlotPicker
        key={tries} // loads the times again after a refusal
        salon={salon}
        staffIds={[booking.staffId]}
        duration={booking.duration}
        ignoreId={busyIdOf(booking)}
        value={slot}
        onChange={setSlot}
      />
      <div className="mt-6 space-y-4">
        <FormError>{error}</FormError>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Keep current time
          </Button>
          <Button
            disabled={!slot.time || busy}
            onClick={async () => {
              const failed = await save(
                createClient().rpc("reschedule_booking", { p_booking: booking.id, p_date: slot.date, p_time: slot.time }),
                `Moved to ${formatDate(slot.date)}, ${formatTime(slot.time)}`,
              );
              if (!failed) return onClose();
              setSlot({ ...slot, time: "" });
              setTries(tries + 1);
              setError(failed);
            }}
          >
            {busy ? "Saving…" : "Reschedule"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function ProfileForm({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Edit profile" onClose={onClose}>
      <form
        noValidate
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          const patch = { name: f.name.trim(), phone: f.phone.trim(), city: f.city };
          const next: Errors = {
            name: patch.name.length < 2 ? "Enter your name" : undefined,
            phone: isPhone(f.phone) ? undefined : "Use a Sri Lankan number like 077 123 4567",
          };
          setErrors(next);
          if (Object.values(next).some(Boolean)) return;
          setBusy(true);
          const { error } = await createClient().from("profiles").update(patch).eq("id", customer.id);
          setBusy(false);
          if (error) return setErrors({ form: "We couldn't save your changes. Check your connection and try again." });
          updateCustomer(customer.id, patch);
          toast("Profile updated");
          onClose();
        }}
      >
        <Field label="Full name" error={errors.name}>
          <input name="name" defaultValue={customer.name} className={inputClass} />
        </Field>
        <Field label="Email" hint="This is your login, so it can't be changed here.">
          <input value={customer.email} disabled className={`${inputClass} bg-sand/60 text-muted`} />
        </Field>
        <Field label="Mobile number" error={errors.phone}>
          <input name="phone" type="tel" defaultValue={customer.phone} className={inputClass} />
        </Field>
        <Field label="City">
          <select name="city" defaultValue={customer.city} className={inputClass}>
            {CITIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <FormError>{errors.form}</FormError>
        <div className="flex justify-end">
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
