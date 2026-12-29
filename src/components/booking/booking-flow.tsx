"use client";

import Link from "next/link";
import { ArrowLeft, Check, CircleCheck, Clock, Hourglass, Send, Users, Zap } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createBooking } from "@/lib/actions";
import { staffForService } from "@/lib/availability";
import { formatDate, formatDuration, formatTime, lkr, PLATFORM_FEE } from "@/lib/format";
import { useCurrentCustomer, useDb, useReady } from "@/lib/store";
import type { Booking } from "@/lib/types";
import { Photo } from "../photo";
import { SalonUnavailable } from "../salon-sections";
import { SlotPicker, type SlotValue } from "../slot-picker";
import { Avatar, Button, ButtonLink, FormError, PageSkeleton, StatusBadge } from "../ui";
import { GuestDetails } from "./guest-details";
import { Payment } from "./payment";

const STEPS = ["Service", "Stylist", "Date & time", "Summary", "Confirmation", "Payment"];
const ANY = "any";

function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className="flex w-full items-center gap-4 rounded-2xl border border-line bg-white p-4 text-left transition-all hover:border-muted hover:shadow-card aria-pressed:border-rose aria-pressed:bg-blush/50 sm:p-5"
    >
      <span className="flex min-w-0 flex-1 items-center gap-4">{children}</span>
      <span
        className={`flex size-6 shrink-0 items-center justify-center rounded-full border ${selected ? "border-rose bg-rose text-white" : "border-line"}`}
      >
        {selected && <Check className="size-3.5" strokeWidth={3} />}
      </span>
    </button>
  );
}

/** Choices kept while a guest logs in or signs up. In localStorage because the email link opens a new tab. */
interface Draft {
  salonId: string;
  savedAt: number;
  serviceId: string;
  staffId: string;
  slot: SlotValue;
  mode: Booking["type"] | null;
}
const DRAFT_KEY = "salonconnect-booking";
const DRAFT_LIFE = 24 * 60 * 60 * 1000;

function readDraft(salonId: string): Draft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as Draft | null;
    return draft?.salonId === salonId && Date.now() - draft.savedAt < DRAFT_LIFE ? draft : null;
  } catch {
    return null;
  }
}

function storeDraft(draft: Draft | null) {
  try {
    if (draft) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Storage blocked: the guest picks again after logging in.
  }
}

interface FlowProps {
  salonId: string;
  initialService: string;
  /** Set on a salon's own website, so the flow never links out to other salons. */
  home?: string;
}

/** Waits for browser storage, so a saved draft can be the starting point. */
export const BookingFlow = (props: FlowProps) => (useReady() ? <Flow {...props} /> : <PageSkeleton />);

function Flow({ salonId, initialService, home }: FlowProps) {
  const { salons } = useDb();
  const customer = useCurrentCustomer();
  const salon = salons.find((s) => s.id === salonId);

  const [draft] = useState(() => readDraft(salonId));
  const [step, setStep] = useState(draft && salon?.services.some((s) => s.id === draft.serviceId) ? 3 : 0);
  const [serviceId, setServiceId] = useState(draft?.serviceId ?? initialService);
  const [staffId, setStaffId] = useState(draft?.staffId ?? ANY);
  const [slot, setSlot] = useState<SlotValue>(draft?.slot ?? { date: "", time: "" });
  const [mode, setMode] = useState<Booking["type"] | null>(draft?.mode ?? null);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Booking | null>(null);

  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const doneId = done?.id;
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step, doneId]);

  // Used once: a later visit to this page starts fresh.
  useEffect(() => storeDraft(null), []);
  const saveDraft = () => {
    storeDraft({ salonId, savedAt: Date.now(), serviceId, staffId, slot, mode });
  };

  if (!salon || salon.status !== "approved") return <SalonUnavailable standalone={!!home} />;

  const go = (n: number) => {
    moved.current = true;
    setError("");
    setStep(n);
  };

  const services = salon.services.filter((s) => staffForService(salon, s.id).length);
  const service = services.find((s) => s.id === serviceId);
  const team = service ? staffForService(salon, service.id) : [];
  const stylist = team.find((s) => s.id === staffId);
  const canInstant = salon.bookingMode === "auto";
  const type: Booking["type"] = canInstant ? (mode ?? "instant") : "request";
  const total = (service?.price ?? 0) + PLATFORM_FEE;

  const chooseService = (id: string) => {
    if (id === serviceId) return;
    setServiceId(id);
    setStaffId(ANY);
    setSlot({ date: "", time: "" });
  };
  const chooseStaff = (id: string) => {
    if (id === staffId) return;
    setStaffId(id);
    setSlot({ date: "", time: "" });
  };

  const pay = async () => {
    if (!service || !customer) return;
    setPaying(true);
    setError("");
    await new Promise((r) => setTimeout(r, 1400)); // stands in for the payment provider
    const result = createBooking({
      salonId,
      serviceId: service.id,
      staffId: stylist?.id ?? null,
      customerId: customer.id,
      type,
      ...slot,
    });
    setPaying(false);
    moved.current = true;
    if (result.ok) return setDone(result.value);
    setSlot({ ...slot, time: "" });
    setStep(2);
    setError(result.error);
  };

  if (done) {
    const confirmed = done.status === "confirmed";
    return (
      <div className="wrap max-w-2xl py-14">
        <div className="card animate-rise p-7 text-center shadow-card sm:p-12">
          <span
            className={`mx-auto flex size-16 items-center justify-center rounded-full ${confirmed ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
          >
            {confirmed ? <CircleCheck className="size-8" /> : <Hourglass className="size-7" />}
          </span>
          <h1 ref={heading} tabIndex={-1} className="mt-6 font-display text-4xl outline-none">
            {confirmed ? "You're booked in" : "Request sent"}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-muted">
            {confirmed
              ? `${done.salonName} is expecting you. You can reschedule or cancel from your bookings.`
              : `${done.salonName} will accept or decline your request. If they decline, your simulated payment is released in full.`}
          </p>
          <dl className="mt-8 divide-y divide-line border-y border-line text-left text-sm">
            {[
              ["Reference", done.id],
              ["Service", done.serviceName],
              ["Stylist", done.staffName],
              ["When", `${formatDate(done.date, true)}, ${formatTime(done.time)}`],
              [confirmed ? "Paid" : "Authorised", lkr(done.price + done.fee)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 py-3">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
            <div className="flex items-center justify-between py-3">
              <dt className="text-muted">Status</dt>
              <dd>
                <StatusBadge status={done.status} />
              </dd>
            </div>
          </dl>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/account">View my bookings</ButtonLink>
            <ButtonLink href={home ?? "/salons"} variant="secondary">
              {home ? `Back to ${done.salonName}` : "Explore more salons"}
            </ButtonLink>
          </div>
        </div>
      </div>
    );
  }

  const TITLES = [
    "Choose a service",
    "Choose your stylist",
    "Pick a date and time",
    "Check your booking",
    "How would you like to book?",
    "Payment",
  ];
  const canContinue = [!!service, !!service, !!slot.time, !!customer, true, false][step];
  const summary: [string, string | undefined][] = [
    ["Service", service?.name],
    ["Stylist", service && step > 0 ? (stylist?.name ?? "Any available stylist") : undefined],
    ["Date", slot.date ? formatDate(slot.date) : undefined],
    ["Time", slot.time ? formatTime(slot.time) : undefined],
  ];

  return (
    <div className="wrap py-8 lg:py-12">
      <Link
        href={home ?? `/salons/${salon.id}`}
        className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" /> {salon.name}
      </Link>

      <ol className="mt-6 flex gap-1.5 sm:gap-2" aria-label="Booking steps">
        {STEPS.map((label, i) => (
          <li key={label} className="flex-1">
            <button
              type="button"
              disabled={i >= step || paying}
              aria-current={i === step ? "step" : undefined}
              onClick={() => go(i)}
              className="group w-full text-left"
            >
              <span
                className={`block h-1 rounded-full transition-colors ${i < step ? "bg-petal group-hover:bg-rose" : i === step ? "bg-rose" : "bg-line"}`}
              />
              <span
                className={`mt-2 hidden text-sm sm:block ${i === step ? "font-medium" : "text-muted"}`}
              >
                {label}
              </span>
              <span className="sr-only sm:hidden">{label}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-muted sm:hidden">
        Step {step + 1} of {STEPS.length}
      </p>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_21rem]">
        <div className="min-w-0">
          <h1 ref={heading} tabIndex={-1} className="mb-6 font-display text-3xl outline-none sm:text-4xl">
            {TITLES[step]}
          </h1>
          {error && (
            <div className="mb-6">
              <FormError>{error}</FormError>
            </div>
          )}

          <div key={step} className="animate-rise">
            {step === 0 && (
              <div className="space-y-3">
                {!services.length && <p className="text-muted">This salon isn&apos;t taking online bookings yet.</p>}
                {services.map((s) => (
                  <Choice key={s.id} selected={s.id === serviceId} onClick={() => chooseService(s.id)}>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap justify-between gap-x-4">
                        <span className="font-medium">{s.name}</span>
                        <span className="font-semibold tabular-nums">{lkr(s.price)}</span>
                      </span>
                      <span className="mt-1 block text-sm text-muted">{s.description}</span>
                      <span className="mt-1.5 flex items-center gap-1.5 text-sm text-muted">
                        <Clock className="size-3.5" /> {formatDuration(s.duration)}
                      </span>
                    </span>
                  </Choice>
                ))}
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Choice selected={!stylist} onClick={() => chooseStaff(ANY)}>
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-sand text-rose">
                    <Users className="size-5" />
                  </span>
                  <span>
                    <span className="block font-medium">Any Available Stylist</span>
                    <span className="block text-sm text-muted">Shows the most times</span>
                  </span>
                </Choice>
                {team.map((m) => (
                  <Choice key={m.id} selected={m.id === staffId} onClick={() => chooseStaff(m.id)}>
                    <Avatar name={m.name} className="size-12" />
                    <span>
                      <span className="block font-medium">{m.name}</span>
                      <span className="block text-sm text-muted">{m.title}</span>
                    </span>
                  </Choice>
                ))}
              </div>
            )}

            {step === 2 && service && (
              <SlotPicker
                salon={salon}
                staffIds={stylist ? [stylist.id] : team.map((m) => m.id)}
                duration={service.duration}
                value={slot}
                onChange={(v) => {
                  setError("");
                  setSlot(v);
                }}
              />
            )}

            {step === 3 && service && (
              <>
                <dl className="card divide-y divide-line px-6">
                  {[
                    ["Salon", `${salon.name}, ${salon.city}`, null],
                    ["Service", `${service.name} (${formatDuration(service.duration)})`, 0],
                    ["Stylist", stylist?.name ?? "Any available stylist", 1],
                    ["Date", formatDate(slot.date, true), 2],
                    ["Time", formatTime(slot.time), 2],
                  ].map(([k, v, back]) => (
                    <div key={k} className="flex items-center gap-4 py-4">
                      <dt className="w-20 shrink-0 text-sm text-muted">{k}</dt>
                      <dd className="flex-1 font-medium">{v}</dd>
                      {typeof back === "number" && (
                        <button
                          type="button"
                          onClick={() => go(back)}
                          aria-label={`Change ${String(k).toLowerCase()}`}
                          className="text-sm text-rose underline-offset-4 hover:underline"
                        >
                          Change
                        </button>
                      )}
                    </div>
                  ))}
                </dl>
                <dl className="card mt-4 space-y-3 p-6">
                  <div className="flex justify-between">
                    <dt className="text-muted">Service price</dt>
                    <dd className="tabular-nums">{lkr(service.price)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">Platform booking fee</dt>
                    <dd className="tabular-nums">{lkr(PLATFORM_FEE)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-line pt-3 text-lg font-semibold">
                    <dt>Total amount</dt>
                    <dd className="tabular-nums">{lkr(total)}</dd>
                  </div>
                </dl>
                {customer ? (
                  <p className="mt-5 text-sm text-muted">
                    Booking as <span className="font-medium text-ink">{customer.name}</span>, {customer.phone}
                  </p>
                ) : (
                  <GuestDetails next={`${home ?? `/salons/${salonId}`}/book`} onLeave={saveDraft} />
                )}
              </>
            )}

            {step === 4 && (
              <div className="space-y-3">
                {canInstant && (
                  <Choice selected={type === "instant"} onClick={() => setMode("instant")}>
                    <Zap className="size-6 shrink-0 text-rose" />
                    <span>
                      <span className="block font-medium">Instant Booking</span>
                      <span className="mt-0.5 block text-sm text-muted">
                        Your appointment is confirmed as soon as you pay.
                      </span>
                    </span>
                  </Choice>
                )}
                <Choice selected={type === "request"} onClick={() => setMode("request")}>
                  <Send className="size-6 shrink-0 text-rose" />
                  <span>
                    <span className="block font-medium">Request Booking</span>
                    <span className="mt-0.5 block text-sm text-muted">
                      The salon reviews your request first. Your slot is held while you wait.
                    </span>
                  </span>
                </Choice>
                {!canInstant && (
                  <p className="pt-2 text-sm text-muted">
                    {salon.name} approves every booking personally, so instant booking isn&apos;t offered here.
                  </p>
                )}
              </div>
            )}

            {step === 5 && service && (
              <Payment price={service.price} busy={paying} request={type === "request"} onPay={pay} />
            )}
          </div>

          {step < 5 && (
            <div className="mt-8 flex justify-between gap-3 border-t border-line pt-6">
              {step > 0 ? (
                <Button variant="ghost" onClick={() => go(step - 1)}>
                  Back
                </Button>
              ) : (
                <span />
              )}
              <Button size="lg" disabled={!canContinue} onClick={() => go(step + 1)}>
                {step === 4 ? "Continue to payment" : "Continue"}
              </Button>
            </div>
          )}
        </div>

        <aside className="hidden lg:block">
          <div className="card sticky top-24 overflow-hidden shadow-card">
            <div className="relative h-36 bg-sand">
              <Photo src={salon.cover} alt="" sizes="340px" />
            </div>
            <div className="p-6">
              <p className="font-display text-xl">{salon.name}</p>
              <p className="text-sm text-muted">{salon.address}</p>
              <dl className="mt-5 space-y-2.5 border-t border-line pt-5 text-sm">
                {summary.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <dt className="text-muted">{k}</dt>
                    <dd className={`text-right ${v ? "font-medium" : "text-muted"}`}>{v ?? "Not chosen"}</dd>
                  </div>
                ))}
              </dl>
              {service && (
                <dl className="mt-5 space-y-2.5 border-t border-line pt-5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted">Service price</dt>
                    <dd className="tabular-nums">{lkr(service.price)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">Booking fee</dt>
                    <dd className="tabular-nums">{lkr(PLATFORM_FEE)}</dd>
                  </div>
                  <div className="flex justify-between text-base font-semibold">
                    <dt>Total</dt>
                    <dd className="tabular-nums">{lkr(total)}</dd>
                  </div>
                </dl>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
