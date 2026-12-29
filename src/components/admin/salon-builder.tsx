"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CircleAlert, CircleCheck, Copy, ExternalLink, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CATEGORIES, CITIES } from "@/data/categories";
import { SERVICE_TEMPLATES } from "@/data/service-templates";
import { THEMES, themeStyle } from "@/data/themes";
import { newId, saveSalon } from "@/lib/actions";
import { formatDuration, lkr, todayKey } from "@/lib/format";
import { CHECKS, salonProblems, slugify, type Problem } from "@/lib/salon-rules";
import { useDb } from "@/lib/store";
import type { BookingMode, CategoryId, Enquiry, Salon, Service, Staff, ThemeId } from "@/lib/types";
import { PageTitle } from "../dashboard-shell";
import { HoursEditor, ImageFields } from "../salon-fields";
import { SalonHero } from "../salon-site";
import { toast } from "../toast";
import { Button, ButtonLink, CheckPill, ConfirmDialog, EmptyState, Field, FormError, inputClass } from "../ui";

const STEPS = ["Business", "Website", "Hours", "Services", "Team", "Review"];
const REVIEW = 5;

const blank = (e?: Enquiry): Salon => ({
  id: slugify(e?.salonName ?? ""),
  name: e?.salonName ?? "",
  ownerName: e?.contactName ?? "",
  email: e?.email ?? "",
  phone: e?.phone ?? "",
  city: e?.city ?? CITIES[0],
  area: "",
  address: "",
  registrationNo: "",
  checks: { registration: false, owner: false, premises: false },
  tagline: "",
  description: "",
  theme: "rose",
  cover: "",
  gallery: [],
  rating: 0,
  reviewCount: 0,
  reviews: [],
  featured: false,
  hours: Array.from({ length: 7 }, (_, d) => ({ open: "09:00", close: "18:00", closed: d === 0 })),
  services: [],
  staff: [],
  bookingMode: "auto",
  status: "draft",
  registeredOn: todayKey(),
});

export function NewSalon({ enquiryId }: { enquiryId: string }) {
  const enquiry = useDb().enquiries.find((e) => e.id === enquiryId);
  return <SalonBuilder key={enquiryId} initial={blank(enquiry)} isNew enquiry={enquiry} />;
}

export function EditSalon({ id }: { id: string }) {
  const salon = useDb().salons.find((s) => s.id === id);
  if (!salon)
    return (
      <EmptyState icon={CircleAlert} title="Salon not found" action={<ButtonLink href="/admin/salons">All salons</ButtonLink>} />
    );
  return <SalonBuilder key={id} initial={salon} />;
}

const Panel = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="card p-6 shadow-card sm:p-8">
    <h2 className="font-display text-2xl">{title}</h2>
    {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    <div className="mt-5">{children}</div>
  </section>
);

function SalonBuilder({ initial, isNew = false, enquiry }: { initial: Salon; isNew?: boolean; enquiry?: Enquiry }) {
  const router = useRouter();
  const { salons } = useDb();
  const [salon, setSalon] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(false);
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState<number[]>([]);
  const [dirty, setDirty] = useState(false);
  const [published, setPublished] = useState(false);
  const [formError, setFormError] = useState("");
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const live = initial.status !== "draft";
  const set = (patch: Partial<Salon>) => {
    setSalon({ ...salon, ...patch });
    setDirty(true);
    setFormError("");
  };
  const problems = salonProblems(
    salon,
    // While creating, a salon with this address is a clash. While editing, it is the salon itself.
    isNew ? salons : salons.filter((s) => s.id !== initial.id),
  );
  const errorFor = (field: string) =>
    tried.includes(step) ? problems.find((p) => p.step === step && p.field === field)?.text : undefined;

  const go = (n: number) => {
    setTried([...new Set([...tried, step])]);
    setStep(n);
    top.current?.scrollIntoView({ block: "start" });
  };
  const next = () => {
    // Verification can be finished later, but nothing is published without it.
    if (problems.some((p) => p.step === step && p.field !== "checks")) {
      setTried([...new Set([...tried, step])]);
      return toast("Check the highlighted fields", "error");
    }
    go(step + 1);
  };

  const save = (status: Salon["status"]) => {
    const clean: Salon = {
      ...salon,
      name: salon.name.trim(),
      ownerName: salon.ownerName.trim(),
      email: salon.email.trim(),
      status,
    };
    const result = saveSalon(clean, isNew, enquiry?.id);
    if (!result.ok) {
      setFormError(result.error);
      return false;
    }
    setSalon(clean);
    setDirty(false);
    return true;
  };
  const canDraft = salon.name.trim().length >= 2 && !problems.some((p) => p.field === "id");
  const saveDraft = () => {
    if (!canDraft) {
      setTried([...new Set([...tried, 0, 1])]);
      return toast("Add a salon name and a free web address first", "error");
    }
    if (!save("draft")) return;
    toast("Draft saved");
    if (isNew) router.replace(`/admin/salons/${salon.id}/edit`);
  };

  if (published) return <Published salon={salon} />;

  return (
    <div ref={top} className="scroll-mt-8">
      <Link href="/admin/salons" className="mb-4 inline-flex items-center gap-2 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Salons
      </Link>
      <PageTitle
        title={isNew ? "Create a salon website" : `Edit ${initial.name}`}
        action={
          !live && (
            <Button variant="secondary" onClick={saveDraft}>
              Save draft
            </Button>
          )
        }
      >
        {isNew && "Enter the details once. The website, booking page and owner login are created for you."}
      </PageTitle>

      <ol className="flex gap-1.5 sm:mb-8 sm:gap-2" aria-label="Setup steps">
        {STEPS.map((label, i) => {
          const bad = tried.includes(i) && problems.some((p) => p.step === i);
          return (
            <li key={label} className="flex-1">
              <button
                type="button"
                aria-current={i === step ? "step" : undefined}
                onClick={() => go(i)}
                className="group w-full text-left"
              >
                <span
                  className={`block h-1 rounded-full transition-colors ${i === step ? "bg-rose" : bad ? "bg-amber-400" : tried.includes(i) ? "bg-petal" : "bg-line group-hover:bg-petal"}`}
                />
                <span className={`mt-2 hidden text-sm sm:block ${i === step ? "font-medium" : "text-muted"}`}>{label}</span>
                <span className="sr-only sm:hidden">{label}</span>
                {bad && <span className="sr-only">, incomplete</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mb-6 mt-3 text-sm text-muted sm:hidden">
        Step {step + 1} of {STEPS.length}: {STEPS[step]}
      </p>
      {formError && (
        <div className="mb-6">
          <FormError>{formError}</FormError>
        </div>
      )}

      <div key={step} className="animate-rise space-y-6">
        {step === 0 && (
          <>
            {enquiry && (
              <p className="rounded-2xl bg-blush px-5 py-4 text-sm">
                From their enquiry: {enquiry.message}
              </p>
            )}
            <Panel title="Business details" note="Use the details exactly as they appear on the registration certificate.">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Salon name" error={errorFor("name")}>
                  <input
                    value={salon.name}
                    onChange={(e) =>
                      set({ name: e.target.value, ...(isNew && !slugTouched && { id: slugify(e.target.value) }) })
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="Business registration number" error={errorFor("registrationNo")}>
                  <input
                    value={salon.registrationNo}
                    onChange={(e) => set({ registrationNo: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label="Owner's name" error={errorFor("ownerName")}>
                  <input value={salon.ownerName} onChange={(e) => set({ ownerName: e.target.value })} className={inputClass} />
                </Field>
                <Field label="Phone" error={errorFor("phone")}>
                  <input
                    type="tel"
                    value={salon.phone}
                    onChange={(e) => set({ phone: e.target.value })}
                    placeholder="011 234 5678"
                    className={inputClass}
                  />
                </Field>
                <Field label="Owner's email" error={errorFor("email")} hint="The owner logs in with this." className="sm:col-span-2">
                  <input
                    type="email"
                    value={salon.email}
                    onChange={(e) => set({ email: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label="City">
                  <select value={salon.city} onChange={(e) => set({ city: e.target.value })} className={inputClass}>
                    {CITIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Area" error={errorFor("area")}>
                  <input
                    value={salon.area}
                    onChange={(e) => set({ area: e.target.value })}
                    placeholder="Colombo 05"
                    className={inputClass}
                  />
                </Field>
                <Field label="Address" error={errorFor("address")} className="sm:col-span-2">
                  <input value={salon.address} onChange={(e) => set({ address: e.target.value })} className={inputClass} />
                </Field>
              </div>
            </Panel>
            <Panel title="Verification" note="All three are required to publish. You can save a draft and come back.">
              <div className="space-y-3">
                {CHECKS.map((c) => (
                  <label
                    key={c.key}
                    className="flex cursor-pointer gap-4 rounded-2xl border border-line p-4 transition-colors hover:border-muted has-checked:border-rose has-checked:bg-blush/50"
                  >
                    <input
                      type="checkbox"
                      checked={salon.checks[c.key]}
                      onChange={(e) => set({ checks: { ...salon.checks, [c.key]: e.target.checked } })}
                      className="mt-0.5 size-5 shrink-0 accent-rose"
                    />
                    <span>
                      <span className="block font-medium">{c.label}</span>
                      <span className="block text-sm text-muted">{c.detail}</span>
                    </span>
                  </label>
                ))}
              </div>
            </Panel>
          </>
        )}

        {step === 1 && (
          <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
            <div className="min-w-0 space-y-6">
              <Panel title="Name and words">
                <div className="space-y-5">
                  <Field
                    label="Web address"
                    error={errorFor("id")}
                    hint={isNew ? "This can't be changed later, so shared links keep working." : "Fixed, so shared links keep working."}
                  >
                    <span className="flex items-center rounded-xl border border-line bg-white pl-3.5 text-sm text-muted focus-within:border-rose focus-within:ring-2 focus-within:ring-petal">
                      /s/
                      <input
                        value={salon.id}
                        disabled={!isNew}
                        onChange={(e) => {
                          setSlugTouched(true);
                          set({ id: e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-") });
                        }}
                        className="min-h-11 w-full bg-transparent pr-3 text-base text-ink focus:outline-none disabled:text-muted sm:text-sm"
                      />
                    </span>
                  </Field>
                  <Field label="Tagline" error={errorFor("tagline")}>
                    <input
                      value={salon.tagline}
                      onChange={(e) => set({ tagline: e.target.value })}
                      placeholder="What are they best known for?"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Description" error={errorFor("description")}>
                    <textarea
                      rows={4}
                      value={salon.description}
                      onChange={(e) => set({ description: e.target.value })}
                      className={inputClass}
                    />
                  </Field>
                </div>
              </Panel>
              <Panel title="Colours">
                <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Website colours">
                  {(Object.keys(THEMES) as ThemeId[]).map((id) => (
                    <label
                      key={id}
                      className="flex cursor-pointer items-center gap-2.5 rounded-full border border-line py-2 pl-2 pr-4 text-sm transition-colors hover:border-muted has-checked:border-ink has-checked:bg-sand has-focus-visible:outline-2"
                    >
                      <input
                        type="radio"
                        name="theme"
                        className="sr-only"
                        checked={salon.theme === id}
                        onChange={() => set({ theme: id })}
                      />
                      <span
                        className="size-7 rounded-full border border-black/5"
                        style={{ background: `linear-gradient(135deg, ${THEMES[id].accent} 50%, ${THEMES[id].soft} 50%)` }}
                      />
                      {THEMES[id].name}
                    </label>
                  ))}
                </div>
              </Panel>
              <Panel title="Photos">
                <ImageFields
                  cover={salon.cover}
                  gallery={salon.gallery}
                  onCover={(cover) => set({ cover })}
                  onGallery={(gallery) => set({ gallery })}
                />
                <FormError>{errorFor("cover")}</FormError>
              </Panel>
            </div>
            <Preview salon={salon} />
          </div>
        )}

        {step === 2 && (
          <>
            <Panel title="Opening hours">
              <HoursEditor hours={salon.hours} onChange={(hours) => set({ hours })} />
              <FormError>{errorFor("hours")}</FormError>
            </Panel>
            <Panel title="Booking confirmation" note="The owner can change this later.">
              <select
                aria-label="Booking confirmation"
                value={salon.bookingMode}
                onChange={(e) => set({ bookingMode: e.target.value as BookingMode })}
                className={inputClass}
              >
                <option value="auto">Confirm bookings automatically</option>
                <option value="manual">Owner approves each booking</option>
              </select>
            </Panel>
          </>
        )}

        {step === 3 && <ServicesStep salon={salon} set={set} errorFor={errorFor} />}
        {step === 4 && <TeamStep salon={salon} set={set} errorFor={errorFor} />}
        {step === REVIEW && <Review salon={salon} problems={problems} go={go} />}
      </div>

      <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-line pt-6">
        {step > 0 ? (
          <Button variant="ghost" onClick={() => go(step - 1)}>
            Back
          </Button>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap gap-3">
          {live && (
            <Button
              variant={step === REVIEW ? "primary" : "secondary"}
              size="lg"
              disabled={!dirty || problems.length > 0}
              onClick={() => save(initial.status) && toast("Changes saved")}
            >
              Save changes
            </Button>
          )}
          {step < REVIEW ? (
            <Button size="lg" onClick={next}>
              Continue
            </Button>
          ) : (
            !live && (
              <Button size="lg" disabled={problems.length > 0} onClick={() => save("approved") && setPublished(true)}>
                Publish website
              </Button>
            )
          )}
        </div>
      </div>
    </div>
  );
}

const Preview = ({ salon }: { salon: Salon }) => (
  <aside aria-label="Website preview" className="xl:sticky xl:top-8">
    <p className="mb-2 text-sm font-medium">Preview</p>
    <div style={themeStyle(salon.theme)} className="overflow-hidden rounded-3xl border border-line bg-ivory shadow-card">
      <SalonHero salon={salon} small />
      <div className="bg-blush p-6">
        <p className="line-clamp-4 break-words text-sm leading-relaxed">
          {salon.description || "The description appears here."}
        </p>
        <span className="mt-5 inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-medium text-white">
          Book Appointment
        </span>
      </div>
    </div>
  </aside>
);

interface StepProps {
  salon: Salon;
  set: (patch: Partial<Salon>) => void;
  errorFor: (field: string) => string | undefined;
}

function ServicesStep({ salon, set, errorFor }: StepProps) {
  const [replacing, setReplacing] = useState<string | null>(null);
  const update = (id: string, patch: Partial<Service>) =>
    set({ services: salon.services.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  // New services go to everyone already on the team; unassign on the next step.
  const append = (added: Service[], keep: Service[]) => {
    const kept = keep.map((s) => s.id);
    set({
      services: [...keep, ...added],
      staff: salon.staff.map((m) => ({
        ...m,
        serviceIds: [...m.serviceIds.filter((x) => kept.includes(x)), ...added.map((s) => s.id)],
      })),
    });
  };
  const applyTemplate = (name: string) =>
    append(
      SERVICE_TEMPLATES[name].map(([n, category, price, duration, description]) => ({
        id: newId("s"),
        name: n,
        category,
        price,
        duration,
        description,
      })),
      [],
    );
  const remove = (id: string) =>
    append(
      [],
      salon.services.filter((s) => s.id !== id),
    );

  return (
    <>
      <Panel title="Start from a template" note="Fills in common services. Replace the example prices with the salon's own.">
        <div className="flex flex-wrap gap-2">
          {Object.keys(SERVICE_TEMPLATES).map((name) => (
            <Button
              key={name}
              variant="secondary"
              size="sm"
              onClick={() => (salon.services.length ? setReplacing(name) : applyTemplate(name))}
            >
              {name}
            </Button>
          ))}
        </div>
      </Panel>
      <Panel title="Services and prices">
        <FormError>{errorFor("services")}</FormError>
        <ul className="divide-y divide-line">
          {salon.services.map((s, i) => (
            <li key={s.id} className="py-5 first:pt-0">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-[2fr_1.5fr_1fr_1fr_auto]">
                <Field label="Service" className="col-span-2 md:col-span-1">
                  <input value={s.name} onChange={(e) => update(s.id, { name: e.target.value })} className={inputClass} />
                </Field>
                <Field label="Category" className="col-span-2 md:col-span-1">
                  <select
                    value={s.category}
                    onChange={(e) => update(s.id, { category: e.target.value as CategoryId })}
                    className={inputClass}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Price (LKR)">
                  <input
                    type="number"
                    inputMode="numeric"
                    value={s.price || ""}
                    onChange={(e) => update(s.id, { price: Number(e.target.value) })}
                    className={inputClass}
                  />
                </Field>
                <Field label="Minutes">
                  <input
                    type="number"
                    inputMode="numeric"
                    step={5}
                    value={s.duration || ""}
                    onChange={(e) => update(s.id, { duration: Number(e.target.value) })}
                    className={inputClass}
                  />
                </Field>
                <Button
                  variant="ghost"
                  aria-label={`Remove ${s.name || `service ${i + 1}`}`}
                  onClick={() => remove(s.id)}
                  className="col-span-2 justify-self-start px-3 md:col-span-1 md:self-end"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <input
                aria-label={`Description of ${s.name || `service ${i + 1}`}`}
                placeholder="Short description (optional)"
                value={s.description}
                onChange={(e) => update(s.id, { description: e.target.value })}
                className={`${inputClass} mt-3`}
              />
              {errorFor(s.id) && (
                <p role="alert" className="mt-2 text-sm text-red-700">
                  {errorFor(s.id)}
                </p>
              )}
            </li>
          ))}
        </ul>
        <Button
          variant="soft"
          className="mt-3"
          onClick={() =>
            append(
              [{ id: newId("s"), name: "", description: "", category: "hair", price: 0, duration: 60 }],
              salon.services,
            )
          }
        >
          <Plus className="size-4" /> Add service
        </Button>
      </Panel>
      {replacing && (
        <ConfirmDialog
          title="Replace these services?"
          action="Use template"
          keep="Keep mine"
          onClose={() => setReplacing(null)}
          onConfirm={() => applyTemplate(replacing)}
        >
          The {salon.services.length} services entered so far will be replaced by the {replacing} template.
        </ConfirmDialog>
      )}
    </>
  );
}

function TeamStep({ salon, set, errorFor }: StepProps) {
  const update = (id: string, patch: Partial<Staff>) =>
    set({ staff: salon.staff.map((m) => (m.id === id ? { ...m, ...patch } : m)) });
  const add = () => {
    const open = salon.hours.filter((h) => !h.closed);
    set({
      staff: [
        ...salon.staff,
        {
          id: newId("t"),
          // Many small salons are run by the owner alone, so start with them.
          name: salon.staff.length ? "" : salon.ownerName,
          title: salon.staff.length ? "" : "Owner & Stylist",
          serviceIds: salon.services.map((s) => s.id),
          days: salon.hours.flatMap((h, d) => (h.closed ? [] : [d])),
          start: open.map((h) => h.open).sort()[0] ?? "09:00",
          end: open.map((h) => h.close).sort().at(-1) ?? "18:00",
        },
      ],
    });
  };
  return (
    <Panel title="Team" note="Each person starts with the salon's opening hours. The owner can set individual shifts later.">
      <FormError>{errorFor("staff") ?? errorFor("cover-staff")}</FormError>
      <ul className="divide-y divide-line">
        {salon.staff.map((m, i) => (
          <li key={m.id} className="py-5 first:pt-2">
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <Field label="Name" error={errorFor(m.id)}>
                <input value={m.name} onChange={(e) => update(m.id, { name: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Role">
                <input
                  value={m.title}
                  onChange={(e) => update(m.id, { title: e.target.value })}
                  placeholder="Senior Stylist"
                  className={inputClass}
                />
              </Field>
              <Button
                variant="ghost"
                aria-label={`Remove ${m.name || `team member ${i + 1}`}`}
                onClick={() => set({ staff: salon.staff.filter((x) => x.id !== m.id) })}
                className="justify-self-start px-3 sm:mt-6.5"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
            <fieldset className="mt-4">
              <legend className="mb-2 text-sm text-muted">Performs</legend>
              <div className="flex flex-wrap gap-2">
                {salon.services.map((s) => (
                  <CheckPill
                    key={s.id}
                    checked={m.serviceIds.includes(s.id)}
                    onChange={(e) =>
                      update(m.id, {
                        serviceIds: e.target.checked ? [...m.serviceIds, s.id] : m.serviceIds.filter((x) => x !== s.id),
                      })
                    }
                  >
                    {s.name || "Unnamed service"}
                  </CheckPill>
                ))}
              </div>
            </fieldset>
          </li>
        ))}
      </ul>
      <Button variant="soft" className="mt-3" onClick={add}>
        <Plus className="size-4" /> Add team member
      </Button>
    </Panel>
  );
}

function Review({ salon, problems, go }: { salon: Salon; problems: Problem[]; go: (n: number) => void }) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
      <div className="min-w-0 space-y-6">
        {problems.length ? (
          <Panel title={`${problems.length} ${problems.length === 1 ? "thing" : "things"} to finish`}>
            <ul className="divide-y divide-line">
              {problems.map((p, i) => (
                <li key={i} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <span className="flex gap-2.5">
                    <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" /> {p.text}
                  </span>
                  <Button variant="soft" size="sm" onClick={() => go(p.step)}>
                    Go to {STEPS[p.step]}
                  </Button>
                </li>
              ))}
            </ul>
          </Panel>
        ) : (
          <p className="flex items-center gap-3 rounded-2xl bg-emerald-50 px-5 py-4 text-sm text-emerald-900">
            <CircleCheck className="size-5 shrink-0" /> Everything is complete and verified.
          </p>
        )}
        <Panel title="Summary">
          <dl className="space-y-3 text-sm">
            {[
              ["Web address", `/s/${salon.id}`],
              ["Owner", salon.ownerName],
              ["Owner's login", salon.email],
              ["Location", [salon.address, salon.city].filter(Boolean).join(", ")],
              ["Bookings", salon.bookingMode === "auto" ? "Confirmed automatically" : "Approved by the owner"],
              ["Team", salon.staff.map((m) => m.name).filter(Boolean).join(", ")],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-6">
                <dt className="shrink-0 text-muted">{k}</dt>
                <dd className="break-words text-right font-medium">{v || "Missing"}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-5 divide-y divide-line border-t border-line text-sm">
            {salon.services.map((s) => (
              <li key={s.id} className="flex justify-between gap-4 py-2.5">
                <span>
                  {s.name} <span className="text-muted">{formatDuration(s.duration)}</span>
                </span>
                <span className="tabular-nums">{lkr(s.price)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Preview salon={salon} />
    </div>
  );
}

function Published({ salon }: { salon: Salon }) {
  const origin = window.location.origin;
  const url = `${origin}/s/${salon.id}`;
  const message = `Hello ${salon.ownerName.split(" ")[0]}, your SalonConnect website is ready.\n\nWebsite: ${url}\nManage bookings: ${origin}/login\nLogin email: ${salon.email}`;
  const copy = (text: string, what: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast(`${what} copied`),
      () => toast("Couldn't copy. Select the text instead.", "error"),
    );
  return (
    <div className="card animate-rise mx-auto max-w-2xl p-7 shadow-card sm:p-10">
      <CircleCheck className="size-10 text-emerald-700" />
      <h1 className="mt-5 font-display text-4xl">{salon.name} is live</h1>
      <p className="mt-2 text-muted">
        The website and booking page are ready, and the salon now appears in Explore Salons.
      </p>
      <p className="mt-7 break-all rounded-2xl bg-sand px-5 py-4 font-medium">{url}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <ButtonLink href={`/s/${salon.id}`}>
          <ExternalLink className="size-4" /> Open website
        </ButtonLink>
        <Button variant="secondary" onClick={() => copy(url, "Link")}>
          <Copy className="size-4" /> Copy link
        </Button>
      </div>
      <h2 className="mt-9 border-t border-line pt-7 font-display text-2xl">Tell the owner</h2>
      <p className="mt-1 text-sm text-muted">Nothing is sent automatically. Copy this into WhatsApp or email.</p>
      <p className="mt-4 whitespace-pre-line break-words rounded-2xl border border-line p-5 text-sm leading-relaxed">{message}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="soft" onClick={() => copy(message, "Message")}>
          <Copy className="size-4" /> Copy message
        </Button>
        <ButtonLink href="/admin/salons" variant="ghost">
          Back to salons
        </ButtonLink>
      </div>
    </div>
  );
}
