"use client";

import { ImagePlus, X } from "lucide-react";
import { useState } from "react";
import { CITIES } from "@/data/categories";
import { IMAGE_LIBRARY } from "@/data/images";
import { updateSalon } from "@/lib/actions";
import { DAY_NAMES, isEmail, isPhone } from "@/lib/format";
import type { DayHours } from "@/lib/types";
import { PageTitle } from "../dashboard-shell";
import { Photo } from "../photo";
import { toast } from "../toast";
import { Button, Field, FormError, inputClass, Modal, type Errors } from "../ui";
import { useOwnerSalon } from "./owner-shell";

const MAX_GALLERY = 8;

export function OwnerProfile() {
  const { salon } = useOwnerSalon();
  const [errors, setErrors] = useState<Errors>({});
  const [hours, setHours] = useState<DayHours[]>(salon.hours);
  const [cover, setCover] = useState(salon.cover);
  const [gallery, setGallery] = useState(salon.gallery);
  const [picking, setPicking] = useState<"cover" | "gallery" | null>(null);
  const setDay = (d: number, patch: Partial<DayHours>) =>
    setHours(hours.map((h, i) => (i === d ? { ...h, ...patch } : h)));

  return (
    <>
      <PageTitle title="Salon profile">This is what customers see on your public page.</PageTitle>
      <form
        noValidate
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          const f = Object.fromEntries(
            [...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v).trim()]),
          ) as Record<"name" | "tagline" | "description" | "city" | "area" | "address" | "phone" | "email", string>;
          const badDay = hours.findIndex((h) => !h.closed && !(h.open && h.close && h.close > h.open));
          const next: Errors = {
            name: f.name.length < 2 ? "Enter your salon's name" : undefined,
            description: f.description.length < 20 ? "Write at least 20 characters" : undefined,
            area: f.area.length < 2 ? "Enter a neighbourhood" : undefined,
            address: f.address.length < 5 ? "Enter the street address" : undefined,
            phone: isPhone(f.phone) ? undefined : "Use a number like 011 234 5678",
            email: isEmail(f.email) ? undefined : "Enter a valid email address",
            hours: badDay >= 0 ? `${DAY_NAMES[badDay]}: closing time must be after opening time` : undefined,
          };
          if (!Object.values(next).some(Boolean)) {
            const result = updateSalon(salon.id, { ...f, hours, cover, gallery });
            if (result.ok) toast("Salon profile saved");
            else next.email = result.error;
          }
          setErrors(next);
          if (Object.values(next).some(Boolean)) toast("Check the highlighted fields", "error");
        }}
      >
        <section className="card p-6 shadow-card sm:p-8">
          <h2 className="font-display text-2xl">Details</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label="Salon name" error={errors.name}>
              <input name="name" defaultValue={salon.name} className={inputClass} />
            </Field>
            <Field label="Tagline">
              <input name="tagline" defaultValue={salon.tagline} className={inputClass} />
            </Field>
            <Field label="Description" error={errors.description} className="sm:col-span-2">
              <textarea name="description" rows={4} defaultValue={salon.description} className={inputClass} />
            </Field>
            <Field label="City">
              <select name="city" defaultValue={salon.city} className={inputClass}>
                {CITIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Area" error={errors.area}>
              <input name="area" defaultValue={salon.area} className={inputClass} />
            </Field>
            <Field label="Address" error={errors.address} className="sm:col-span-2">
              <input name="address" defaultValue={salon.address} className={inputClass} />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <input name="phone" type="tel" defaultValue={salon.phone} className={inputClass} />
            </Field>
            <Field label="Email" error={errors.email}>
              <input name="email" type="email" defaultValue={salon.email} className={inputClass} />
            </Field>
          </div>
        </section>

        <section className="card p-6 shadow-card sm:p-8">
          <h2 className="font-display text-2xl">Working hours</h2>
          <div className="mt-4 divide-y divide-line">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => {
              const h = hours[d];
              return (
                <div key={d} className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3">
                  <label className="flex min-h-11 w-36 cursor-pointer items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={!h.closed}
                      onChange={(e) => setDay(d, { closed: !e.target.checked })}
                      className="size-4 accent-rose"
                    />
                    {DAY_NAMES[d]}
                  </label>
                  {h.closed ? (
                    <span className="text-sm text-muted">Closed</span>
                  ) : (
                    <span className="flex items-center gap-2 text-sm">
                      <input
                        type="time"
                        aria-label={`${DAY_NAMES[d]} opens`}
                        value={h.open}
                        onChange={(e) => setDay(d, { open: e.target.value })}
                        className={inputClass}
                      />
                      to
                      <input
                        type="time"
                        aria-label={`${DAY_NAMES[d]} closes`}
                        value={h.close}
                        onChange={(e) => setDay(d, { close: e.target.value })}
                        className={inputClass}
                      />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <FormError>{errors.hours}</FormError>
        </section>

        <section className="card p-6 shadow-card sm:p-8">
          <h2 className="font-display text-2xl">Images</h2>
          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-medium">Cover</p>
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-sand">
                <Photo src={cover} alt="Current cover" sizes="480px" />
              </div>
              <Button variant="secondary" size="sm" className="mt-3" onClick={() => setPicking("cover")}>
                Change cover
              </Button>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">
                Gallery ({gallery.length} of {MAX_GALLERY})
              </p>
              <div className="grid grid-cols-3 gap-2">
                {gallery.map((src, i) => (
                  <div key={src} className="relative aspect-square overflow-hidden rounded-xl bg-sand">
                    <Photo src={src} alt={`Gallery photo ${i + 1}`} sizes="160px" />
                    <button
                      type="button"
                      aria-label={`Remove gallery photo ${i + 1}`}
                      onClick={() => setGallery(gallery.filter((g) => g !== src))}
                      className="absolute right-1.5 top-1.5 rounded-full bg-white/95 p-1.5 shadow-sm hover:text-red-700"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
                {gallery.length < MAX_GALLERY && (
                  <button
                    type="button"
                    onClick={() => setPicking("gallery")}
                    className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-muted/50 text-sm text-muted transition-colors hover:border-rose hover:text-rose"
                  >
                    <ImagePlus className="size-5" /> Add
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        <Button type="submit" size="lg">
          Save profile
        </Button>
      </form>
      {picking && (
        <ImagePicker
          used={picking === "cover" ? [cover] : gallery}
          onClose={() => setPicking(null)}
          onPick={(src) => {
            if (picking === "cover") setCover(src);
            else setGallery([...gallery, src]);
            setPicking(null);
          }}
        />
      )}
    </>
  );
}

function ImagePicker({ used, onPick, onClose }: { used: string[]; onPick: (src: string) => void; onClose: () => void }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  return (
    <Modal title="Choose an image" wide onClose={onClose}>
      <form
        className="mb-6"
        onSubmit={(e) => {
          e.preventDefault();
          const src = url.trim();
          if (!/^https:\/\/\S+\.\S+/.test(src)) setError("Paste a link that starts with https://");
          else if (used.includes(src)) setError("You're already using that image");
          else onPick(src);
        }}
      >
        <Field label="Image link" error={error} hint="Or pick one from the sample library below.">
          <span className="flex gap-2">
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" className={inputClass} />
            <Button type="submit">Use link</Button>
          </span>
        </Field>
      </form>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {IMAGE_LIBRARY.filter((src) => !used.includes(src)).map((src, i) => (
          <button
            key={src}
            type="button"
            aria-label={`Use sample image ${i + 1}`}
            onClick={() => onPick(src)}
            className="relative aspect-square overflow-hidden rounded-xl bg-sand ring-rose ring-offset-2 transition-shadow hover:ring-2"
          >
            <Photo src={src} alt="" sizes="160px" />
          </button>
        ))}
      </div>
    </Modal>
  );
}
