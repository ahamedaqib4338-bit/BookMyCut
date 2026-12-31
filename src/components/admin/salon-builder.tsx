"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CircleAlert, CircleCheck, Copy, ExternalLink, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CATEGORIES, CITIES } from "@/data/categories";
import { SERVICE_TEMPLATES } from "@/data/service-templates";
import { THEMES, themeStyle } from "@/data/themes";
import { isInstant } from "@/lib/availability";
import { formatDuration, lkr, todayKey } from "@/lib/format";
import { tidyPhotos } from "@/lib/photos";
import { CHECKS, hoursRow, salonProblems, slugify, type Problem, type SalonKey } from "@/lib/salon-rules";
import { createClient, problem } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/types";
import type { AdminSalon, CategoryId, Enquiry, Service, Staff, ThemeId } from "@/lib/types";
import { PageTitle } from "../dashboard-shell";
import { HoursEditor, ImageFields } from "../salon-fields";
import { SalonHero } from "../salon-site";
import { toast } from "../toast";
import { Button, ButtonLink, CheckPill, ConfirmDialog, EmptyState, Field, FormError, inputClass } from "../ui";

const STEPS = ["Business", "Website", "Hours", "Services", "Team", "Review"];
const REVIEW = 5;

const blank = (e?: Enquiry): AdminSalon => ({
  dbId: "",
  publicEmail: "",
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
  leadSlots: 2,
  status: "draft",
  registeredOn: todayKey(),
});

/** What the database's save_salon expects. It trims, and works out new from existing by the id. */
const toRow = ({ dbId, id, email, publicEmail, ...s }: AdminSalon) =>
  ({
    id: dbId,
    slug: id,
    name: s.name,
    tagline: s.tagline,
    description: s.description,
    city: s.city,
    area: s.area,
    address: s.address,
    phone: s.phone,
    email: publicEmail.trim(),
    ownerEmail: email,
    ownerName: s.ownerName,
    registrationNo: s.registrationNo,
    checks: { ...s.checks },
    cover: s.cover,
    gallery: s.gallery,
    theme: s.theme,
    hours: hoursRow(s.hours),
    services: s.services.map((x) => ({ ...x })),
    staff: s.staff.map((m) => ({ ...m })),
  }) satisfies Json;

/** `all` is every salon, to catch a clashing web address, phone or registration while typing. */
export const NewSalon = ({ enquiry, all }: { enquiry?: Enquiry; all: SalonKey[] }) => (
  <SalonBuilder key={enquiry?.id} initial={blank(enquiry)} all={all} enquiry={enquiry} />
);

export function EditSalon({ salon, all }: { salon?: AdminSalon; all: SalonKey[] }) {
  if (!salon)
    return (
      <EmptyState icon={CircleAlert} title="Salon not found" action={<ButtonLink href="/admin/salons">All salons</ButtonLink>} />
    );
  return <SalonBuilder key={salon.dbId} initial={salon} all={all} />;
}

const Panel = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="card p-6 shadow-card sm:p-8">
    <h2 className="font-display text-2xl">{title}</h2>
    {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    <div className="mt-5">{children}</div>
  </section>
);

function SalonBuilder({ initial, all, enquiry }: { initial: AdminSalon; all: SalonKey[]; enquiry?: Enquiry }) {
  const router = useRouter();
  const [salon, setSalon] = useState(initial);
  // A new salon gets its id here, so photos can be uploaded before the first save.
  const [folder] = useState(() => initial.dbId || crypto.randomUUID());
  const savedPhotos = useRef([initial.cover, ...initial.gallery]);
  const [slugTouched, setSlugTouched] = useState(false);
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState<number[]>([]);
  const [dirty, setDirty] = useState(false);
  const [published, setPublished] = useState(false);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const isNew = !salon.dbId;
  const live = initial.status !== "draft";
  const set = (patch: Partial<AdminSalon>) => {
    setSalon({ ...salon, ...patch });
    setDirty(true);
    setFormError("");
  };
  const problems = salonProblems(salon, all);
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

  /** Saves everything at once, then publishes if asked. A salon that isn't published yet stays a draft. */
  const save = async (publish = false) => {
    setBusy(true);
    setFormError("");
    const supabase = createClient();
    const saved = await supabase.rpc("save_salon", { p_salon: { ...toRow(salon), newId: folder }, p_enquiry: enquiry?.id });
    const failed = (text: string) => {
      setBusy(false);
      setFormError(text);
      top.current?.scrollIntoView({ block: "start" });
      return false;
    };
    if (saved.error) {
      // 22 and 23: a value the database can't accept, such as a closing time before the opening time.
      if (!/^2[23]/.test(saved.error.code)) return failed(problem(saved.error));
      setTried(STEPS.map((_, i) => i));
      return failed("Some details can't be saved yet. Check the steps marked in yellow.");
    }
    setSalon({ ...salon, dbId: saved.data });
    setDirty(false);
    const photos = [salon.cover, ...salon.gallery];
    void tidyPhotos(folder, savedPhotos.current, photos);
    savedPhotos.current = photos;
    if (publish) {
      const { error } = await supabase.rpc("set_salon_status", { p_salon: saved.data, p_status: "approved" });
      if (error) return failed(`Saved as a draft, but not published. ${problem(error)}`);
    }
    setBusy(false);
    router.refresh();
    return true;
  };
  const canDraft = salon.name.trim().length >= 2 && !problems.some((p) => p.field === "id");
  const saveDraft = async () => {
    if (!canDraft) {
      setTried([...new Set([...tried, 0, 1])]);
      return toast("Add a salon name and a free web address first", "error");
    }
    if (!(await save())) return;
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
            <Button variant="secondary" disabled={busy} onClick={saveDraft}>
              {busy ? "Saving…" : "Save draft"}
            </Button>
          )
        }
      >
        {isNew && "Enter the details once. The website and booking page are created for you."}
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

      <fieldset key={step} disabled={busy} className="min-w-0 animate-rise space-y-6">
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
                    maxLength={100}
                    onChange={(e) =>
                      set({ name: e.target.value, ...(isNew && !slugTouched && { id: slugify(e.target.value) }) })
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="Business registration number" error={errorFor("registrationNo")}>
                  <input
                    value={salon.registrationNo}
                    maxLength={60}
                    onChange={(e) => set({ registrationNo: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label="Owner's name" error={errorFor("ownerName")}>
                  <input maxLength={100} value={salon.ownerName} onChange={(e) => set({ ownerName: e.target.value })} className={inputClass} />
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
                <Field label="Owner's email" error={errorFor("email")} hint="Private. The owner logs in with this." className="sm:col-span-2">
                  <input
                    type="email"
                    value={salon.email}
                    maxLength={200}
                    onChange={(e) => set({ email: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field
                  label="Public email (optional)"
                  error={errorFor("publicEmail")}
                  hint="Shown on the website. Leave empty to show only the phone number."
                  className="sm:col-span-2"
                >
                  <input
                    type="email"
                    value={salon.publicEmail}
                    onChange={(e) => set({ publicEmail: e.target.value })}
                    maxLength={200}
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
                    maxLength={80}
                    onChange={(e) => set({ area: e.target.value })}
                    placeholder="Colombo 05"
                    className={inputClass}
                  />
                </Field>
                <Field label="Address" error={errorFor("address")} className="sm:col-span-2">
                  <input maxLength={200} value={salon.address} onChange={(e) => set({ address: e.target.value })} className={inputClass} />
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
                      maxLength={160}
                      onChange={(e) => set({ tagline: e.target.value })}
                      placeholder="What are they best known for?"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Description" error={errorFor("description")}>
                    <textarea
                      rows={4}
                      value={salon.description}
                      maxLength={2000}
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
                  folder={folder}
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
          </>
        )}

        {step === 3 && <ServicesStep salon={salon} set={set} errorFor={errorFor} />}
        {step === 4 && <TeamStep salon={salon} set={set} errorFor={errorFor} />}
        {step === REVIEW && <Review salon={salon} problems={problems} go={go} />}
      </fieldset>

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
              disabled={busy || !dirty || problems.length > 0}
              onClick={async () => (await save()) && toast("Changes saved")}
            >
              {busy ? "Saving…" : "Save changes"}
            </Button>
          )}
          {step < REVIEW ? (
            <Button size="lg" onClick={next}>
              Continue
            </Button>
          ) : (
            !live && (
              <Button size="lg" disabled={busy || problems.length > 0} onClick={async () => (await save(true)) && setPublished(true)}>
                {busy ? "Publishing…" : "Publish website"}
              </Button>
            )
          )}
        </div>
      </div>
    </div>
  );
}

const Preview = ({ salon }: { salon: AdminSalon }) => (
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
  salon: AdminSalon;
  set: (patch: Partial<AdminSalon>) => void;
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
        id: crypto.randomUUID(),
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
                  <input maxLength={100} value={s.name} onChange={(e) => update(s.id, { name: e.target.value })} className={inputClass} />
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
                maxLength={500}
                onChange={(e) => update(s.id, { description: e.target.value })}
                className={`${inputClass} mt-3`}
              />
              <label className="mt-3 flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={isInstant(s)}
                  onChange={(e) => update(s.id, { instant: e.target.checked })}
                  className="size-4 accent-rose"
                />
                Customers can book this now. Otherwise they send an inquiry first.
              </label>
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
              [{ id: crypto.randomUUID(), name: "", description: "", category: "hair", price: 0, duration: 60 }],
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
    const open = salon.hours.filter((h) => !h.closed && h.open && h.close);
    set({
      staff: [
        ...salon.staff,
        {
          id: crypto.randomUUID(),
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
                <input maxLength={100} value={m.name} onChange={(e) => update(m.id, { name: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Role">
                <input
                  value={m.title}
                  maxLength={100}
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

function Review({ salon, problems, go }: { salon: AdminSalon; problems: Problem[]; go: (n: number) => void }) {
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
              ["Book now", salon.services.filter(isInstant).map((x) => x.name).join(", ") || "None"],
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

function Published({ salon }: { salon: AdminSalon }) {
  const origin = window.location.origin;
  const url = `${origin}/s/${salon.id}`;
  const message = `Hello ${salon.ownerName.split(" ")[0]}, your SalonConnect website is ready.\n\nWebsite: ${url}\n\nI'll send you a separate link to create your login.`;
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
