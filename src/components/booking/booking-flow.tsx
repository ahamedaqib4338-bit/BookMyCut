"use client";

import Link from "next/link";
import { ArrowLeft, ChevronRight, CircleCheck, Clock, Send, Users } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { sendInquiry } from "@/lib/actions";
import { isInstant, staffForService } from "@/lib/availability";
import { formatDate, formatDuration, formatTime, lkr, PLATFORM_FEE } from "@/lib/format";
import { agreedHere, bookingRef, toBooking } from "@/lib/bookings";
import { loadBusy } from "@/lib/busy";
import { getDb, useCurrentCustomer, useReady } from "@/lib/store";
import { createClient, problem } from "@/lib/supabase/client";
import type { Booking, Gender, Inquiry, PublicSalon, Service } from "@/lib/types";
import { Photo } from "../photo";
import { LiveSlotPicker, type SlotValue } from "../slot-picker";
import { Avatar, Button, ButtonLink, Field, FormError, inputClass, PageSkeleton } from "../ui";
import { GuestDetails } from "./guest-details";
import { Payment } from "./payment";

/*
 * Four short steps. Haircuts end with a payment and are booked at once. Everything else ends with a
 * message to the person who would do it: see `sendInquiry`.
 */
const LAST = 3;
const ANY = "any";

function Choice({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-4 rounded-2xl border border-line bg-white p-4 text-left transition-all hover:border-rose hover:shadow-card sm:p-5"
    >
      <span className="flex min-w-0 flex-1 items-center gap-4">{children}</span>
      <ChevronRight className="size-5 shrink-0 text-muted" />
    </button>
  );
}

const ServiceChoice = ({ service: s, onClick }: { service: Service; onClick: () => void }) => (
  <Choice onClick={onClick}>
    <span className="min-w-0 flex-1">
      <span className="flex flex-wrap justify-between gap-x-4">
        <span className="font-medium">{s.name}</span>
        <span className="font-semibold tabular-nums">
          {!isInstant(s) && <span className="font-normal text-muted">From </span>}
          {lkr(s.price)}
        </span>
      </span>
      <span className="mt-1.5 flex items-center gap-1.5 text-sm text-muted">
        <Clock className="size-3.5" /> {formatDuration(s.duration)}
      </span>
    </span>
  </Choice>
);

/** Choices kept while a guest logs in or signs up. In localStorage because the email link opens a new tab. */
interface Draft {
  salonId: string;
  savedAt: number;
  serviceId: string;
  staffId: string;
  slot: SlotValue;
  text: string;
  gender: Gender | "";
}

const GENDERS: { value: Gender; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "private", label: "Don't want to say" },
];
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
  salon: PublicSalon;
  initialService: string;
  /** Set on a salon's own website, so the flow never links out to other salons. */
  home?: string;
}

/** Waits for browser storage, so a saved draft can be the starting point. */
export const BookingFlow = (props: FlowProps) => (useReady() ? <Flow {...props} /> : <PageSkeleton />);

function Flow({ salon, initialService, home }: FlowProps) {
  const salonId = salon.id;
  const customer = useCurrentCustomer();
  const services = salon.services.filter((s) => staffForService(salon, s.id).length);
  const teamFor = (id: string) => (services.some((s) => s.id === id) ? staffForService(salon, id) : []);

  const [draft] = useState(() => {
    const saved = readDraft(salonId);
    return saved && services.some((s) => s.id === saved.serviceId) ? saved : null;
  });
  const [step, setStep] = useState(() => (draft ? LAST : [0, 2][teamFor(initialService).length] ?? 1));
  const [serviceId, setServiceId] = useState(draft?.serviceId ?? initialService);
  const [staffId, setStaffId] = useState(draft?.staffId ?? ANY);
  const [slot, setSlot] = useState<SlotValue>(draft?.slot ?? { date: "", time: "" });
  const [text, setText] = useState(draft?.text ?? "");
  const [picked, setGender] = useState<Gender | "">(draft?.gender ?? "");
  /** Paying, or sending the inquiry */
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [booked, setBooked] = useState<Booking | null>(null);
  const [sent, setSent] = useState<Inquiry | null>(null);

  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const doneId = booked?.id ?? sent?.id;
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step, doneId]);

  // Used once: a later visit to this page starts fresh.
  useEffect(() => storeDraft(null), []);
  const saveDraft = () => {
    storeDraft({ salonId, savedAt: Date.now(), serviceId, staffId, slot, text, gender: picked });
  };

  const go = (n: number) => {
    moved.current = true;
    setError("");
    setStep(n);
  };

  const service = services.find((s) => s.id === serviceId);
  const team = teamFor(serviceId);
  const person = team.length === 1 ? team[0] : team.find((s) => s.id === staffId);
  const instant = !!service && isInstant(service);
  const gender = picked || customer?.gender || "";
  const total = (service?.price ?? 0) + PLATFORM_FEE;
  const haircuts = services.filter(isInstant);
  const others = services.filter((s) => !isInstant(s));

  const chooseService = (id: string) => {
    if (id !== serviceId) {
      setServiceId(id);
      setStaffId(ANY);
      setSlot({ date: "", time: "" });
    }
    go(teamFor(id).length === 1 ? 2 : 1);
  };
  const choosePerson = (id: string) => {
    if (id !== staffId) {
      setStaffId(id);
      setSlot({ date: "", time: "" });
    }
    go(2);
  };
  const timeTaken = (message: string) => {
    moved.current = true;
    setSlot({ ...slot, time: "" });
    setStep(2);
    setError(message);
  };

  const pay = async () => {
    if (!service || !customer) return;
    setPaying(true);
    setError("");
    await new Promise((r) => setTimeout(r, 1400)); // stands in for the payment provider
    const { data, error } = await createClient().rpc("book_appointment", {
      p_service: service.id,
      p_staff: person?.id ?? null!, // null means anyone free
      p_date: slot.date,
      p_time: slot.time,
    });
    setPaying(false);
    if (error) {
      const text = problem(error);
      return text.includes("just been taken") ? timeTaken(text) : setError(text);
    }
    moved.current = true;
    setBooked(toBooking(data, salonId));
  };

  const send = async () => {
    if (!service || !customer || !person) return;
    if (!gender) return setError("Please choose female, male or don't want to say.");
    if (text.trim().length < 3) return setError("Please write a short message.");
    setPaying(true);
    setError("");
    const blocks = await loadBusy(salonId);
    setPaying(false);
    if (!blocks) return setError("Something went wrong. Check your connection and try again.");
    const result = sendInquiry(
      salon,
      { serviceId: service.id, staffId: person.id, customerId: customer.id, gender, text, ...slot },
      { bookings: agreedHere(getDb().bookings), blocks },
    );
    if (!result.ok) return timeTaken(result.error);
    moved.current = true;
    setSent(result.value);
  };

  const done = booked ?? sent;
  if (done)
    return (
      <div className="wrap max-w-2xl py-14">
        <div className="card animate-rise p-7 text-center shadow-card sm:p-12">
          <span
            className={`mx-auto flex size-16 items-center justify-center rounded-full ${booked ? "bg-emerald-50 text-emerald-700" : "bg-blush text-rose"}`}
          >
            {booked ? <CircleCheck className="size-8" /> : <Send className="size-7" />}
          </span>
          <h1 ref={heading} tabIndex={-1} className="mt-6 font-display text-4xl outline-none">
            {booked ? "You are booked" : "Inquiry sent"}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-muted">
            {booked
              ? `${done.salonName} is waiting for you.`
              : `${done.staffName} will reply in your messages. It is not booked yet. When they say yes, you pay there to confirm.`}
          </p>
          <dl className="mt-8 divide-y divide-line border-y border-line text-left text-sm">
            {[
              ["Service", done.serviceName],
              ["With", done.staffName],
              ["When", `${formatDate(done.date, true)}, ${formatTime(done.time)}`],
              ...(booked
                ? [
                    ["Paid", lkr(booked.price + booked.fee)],
                    ["Booking number", bookingRef(booked)],
                  ]
                : []),
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6 py-3">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href={sent ? `/account/messages/${sent.id}` : "/account"}>
              {sent ? "Open messages" : "See my bookings"}
            </ButtonLink>
            <ButtonLink href={home ?? "/salons"} variant="secondary">
              {home ? `Back to ${done.salonName}` : "See more salons"}
            </ButtonLink>
          </div>
        </div>
      </div>
    );

  const STEPS = ["Service", "Person", "Day and time", instant || !service ? "Pay" : "Message"];
  const TITLES = [
    "What do you want?",
    "Who do you want?",
    "Pick a day and time",
    instant ? "Check and pay" : `Write to ${person?.name.split(" ")[0] ?? "the salon"}`,
  ];
  const summary: [string, string | undefined][] = [
    ["Service", service?.name],
    ["With", person?.name ?? (service && step > 1 ? "Anyone free" : undefined)],
    ["Day", slot.date ? formatDate(slot.date) : undefined],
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
              <span className={`mt-2 block text-xs sm:text-sm ${i === step ? "font-medium" : "text-muted"}`}>{label}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_21rem]">
        <div className="min-w-0">
          <h1 ref={heading} tabIndex={-1} className="mb-6 font-display text-3xl outline-none sm:text-4xl">
            {TITLES[step]}
          </h1>
          {error && step !== LAST && (
            <div className="mb-6">
              <FormError>{error}</FormError>
            </div>
          )}

          <div key={step} className="animate-rise">
            {step === 0 && (
              <div className="space-y-10">
                {!services.length && <p className="text-muted">This salon isn&apos;t taking online bookings yet.</p>}
                {[
                  { title: "Haircuts", note: "Pay and book now.", list: haircuts },
                  { title: "Other services", note: "Send an inquiry first. Pay after they say yes.", list: others },
                ].map(
                  ({ title, note, list }) =>
                    list.length > 0 && (
                      <section key={title}>
                        <h2 className="font-display text-2xl">{title}</h2>
                        <p className="mb-4 mt-0.5 text-sm text-muted">{note}</p>
                        <div className="space-y-3">
                          {list.map((s) => (
                            <ServiceChoice key={s.id} service={s} onClick={() => chooseService(s.id)} />
                          ))}
                        </div>
                      </section>
                    ),
                )}
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {instant && (
                  <Choice onClick={() => choosePerson(ANY)}>
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-sand text-rose">
                      <Users className="size-5" />
                    </span>
                    <span>
                      <span className="block font-medium">Anyone free</span>
                      <span className="block text-sm text-muted">Shows the most times</span>
                    </span>
                  </Choice>
                )}
                {team.map((m) => (
                  <Choice key={m.id} onClick={() => choosePerson(m.id)}>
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
              <LiveSlotPicker
                salon={salon}
                staffIds={person ? [person.id] : team.map((m) => m.id)}
                duration={service.duration}
                value={slot}
                onChange={(v) => {
                  setError("");
                  setSlot(v);
                }}
              />
            )}

            {step === LAST && service && (
              <>
                <dl className="card mb-6 divide-y divide-line px-5 lg:hidden">
                  {summary.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 py-3 text-sm">
                      <dt className="text-muted">{k}</dt>
                      <dd className="text-right font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
                {!instant && (
                  <div className="mb-6 space-y-6">
                    <Field label="What do you want?">
                      <textarea
                        rows={5}
                        maxLength={1000}
                        value={text}
                        onChange={(e) => {
                          setError("");
                          setText(e.target.value);
                        }}
                        placeholder="Example: My hair is long. I want light brown colour."
                        className={inputClass}
                      />
                    </Field>
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium">You are</legend>
                      <div className="flex flex-wrap gap-2">
                        {GENDERS.map((g) => (
                          <label
                            key={g.value}
                            className="flex min-h-11 cursor-pointer items-center rounded-full border border-line bg-white px-5 text-sm transition-colors hover:border-muted has-checked:border-rose has-checked:bg-blush has-checked:text-rose has-focus-visible:outline-2 has-focus-visible:outline-rose"
                          >
                            <input
                              type="radio"
                              name="gender"
                              className="sr-only"
                              checked={gender === g.value}
                              onChange={() => {
                                setError("");
                                setGender(g.value);
                              }}
                            />
                            {g.label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                )}
                {!customer ? (
                  <GuestDetails next={`${home ?? `/salons/${salonId}`}/book`} onLeave={saveDraft} />
                ) : instant ? (
                  <>
                    <FormError>{error}</FormError>
                    <Payment price={service.price} busy={paying} onPay={pay} />
                    <p className="mt-3 text-sm text-muted">The salon will see your name and phone number.</p>
                  </>
                ) : (
                  <>
                    {/* Beside the button, so it is seen on a phone. */}
                    <FormError>{error}</FormError>
                    <Button size="lg" className="mt-3 w-full" disabled={paying} onClick={send}>
                      <Send className="size-5" /> Send inquiry
                    </Button>
                    <p className="mt-3 text-sm text-muted">
                      You don&apos;t pay now. The salon will see your name, gender and phone number.
                    </p>
                  </>
                )}
              </>
            )}
          </div>

          {step > 0 && (
            <div className="mt-8 flex justify-between gap-3 border-t border-line pt-6">
              <Button
                variant="ghost"
                disabled={paying}
                onClick={() => go(step === 2 && team.length === 1 ? 0 : step - 1)}
              >
                Back
              </Button>
              {step === 2 && (
                <Button size="lg" disabled={!slot.time} onClick={() => go(LAST)}>
                  Next
                </Button>
              )}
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
                <p className="mt-5 flex justify-between border-t border-line pt-5 font-semibold">
                  <span>{instant ? "Total" : "Price from"}</span>
                  <span className="tabular-nums">{lkr(instant ? total : service.price)}</span>
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
