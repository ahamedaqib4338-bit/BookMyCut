"use client";

import { Lock } from "lucide-react";
import { useState } from "react";
import { updateSalon } from "@/lib/actions";
import { DAY_NAMES, isPhone } from "@/lib/format";
import { PageTitle } from "../dashboard-shell";
import { HoursEditor, ImageFields } from "../salon-fields";
import { toast } from "../toast";
import { Button, Field, FormError, inputClass, type Errors } from "../ui";
import { useOwnerSalon } from "./owner-shell";

export function OwnerProfile() {
  const { salon } = useOwnerSalon();
  const [errors, setErrors] = useState<Errors>({});
  const [hours, setHours] = useState(salon.hours);
  const [cover, setCover] = useState(salon.cover);
  const [gallery, setGallery] = useState(salon.gallery);

  return (
    <>
      <PageTitle title="Salon profile">This is what customers see on your website.</PageTitle>
      <form
        noValidate
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          const f = Object.fromEntries(
            [...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v).trim()]),
          ) as Record<"tagline" | "description" | "phone", string>;
          const badDay = hours.findIndex((h) => !h.closed && !(h.open && h.close && h.close > h.open));
          const next: Errors = {
            description: f.description.length < 20 ? "Write at least 20 characters" : undefined,
            phone: isPhone(f.phone) ? undefined : "Use a number like 011 234 5678",
            hours: badDay >= 0 ? `${DAY_NAMES[badDay]}: closing time must be after opening time` : undefined,
          };
          setErrors(next);
          if (Object.values(next).some(Boolean)) return toast("Check the highlighted fields", "error");
          updateSalon(salon.id, { ...f, hours, cover, gallery });
          toast("Salon profile saved");
        }}
      >
        <section className="card p-6 shadow-card sm:p-8">
          <h2 className="flex items-center gap-2.5 font-display text-2xl">
            <Lock className="size-5 text-rose" /> Verified details
          </h2>
          <p className="mt-1 text-sm text-muted">
            SalonConnect checked these when setting up your website. Contact our team to change them.
          </p>
          <dl className="mt-5 grid gap-5 text-sm sm:grid-cols-2">
            {[
              ["Salon name", salon.name],
              ["Location", `${salon.area}, ${salon.city}`],
              ["Address", salon.address],
              ["Login email", salon.email],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-muted">{k}</dt>
                <dd className="mt-0.5 break-words font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="card p-6 shadow-card sm:p-8">
          <h2 className="font-display text-2xl">About your salon</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label="Tagline">
              <input name="tagline" defaultValue={salon.tagline} className={inputClass} />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <input name="phone" type="tel" defaultValue={salon.phone} className={inputClass} />
            </Field>
            <Field label="Description" error={errors.description} className="sm:col-span-2">
              <textarea name="description" rows={4} defaultValue={salon.description} className={inputClass} />
            </Field>
          </div>
        </section>
        <section className="card p-6 shadow-card sm:p-8">
          <h2 className="mb-4 font-display text-2xl">Working hours</h2>
          <HoursEditor hours={hours} onChange={setHours} />
          <FormError>{errors.hours}</FormError>
        </section>
        <section className="card p-6 shadow-card sm:p-8">
          <h2 className="mb-5 font-display text-2xl">Images</h2>
          <ImageFields cover={cover} gallery={gallery} onCover={setCover} onGallery={setGallery} />
        </section>
        <Button type="submit" size="lg">
          Save profile
        </Button>
      </form>
    </>
  );
}
