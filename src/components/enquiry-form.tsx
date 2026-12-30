"use client";

import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { CITIES } from "@/data/categories";
import { isEmail, isPhone } from "@/lib/format";
import { createClient, problem } from "@/lib/supabase/client";
import { Button, Field, FormError, inputClass, type Errors } from "./ui";

export function EnquiryForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  if (sent)
    return (
      <div role="status">
        <CircleCheck className="size-9 text-emerald-700" />
        <h2 className="mt-4 font-display text-3xl">Thank you</h2>
        <p className="mt-2 text-muted">Our team will call you to check your details and set up your website.</p>
      </div>
    );
  return (
    <form
      noValidate
      className="grid gap-5 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(
          [...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v).trim()]),
        ) as Record<"salonName" | "contactName" | "phone" | "email" | "city" | "message", string>;
        const next: Errors = {
          salonName: f.salonName.length < 2 ? "Enter your salon's name" : undefined,
          contactName: f.contactName.length < 2 ? "Enter your name" : undefined,
          phone: isPhone(f.phone) ? undefined : "Use a number like 077 123 4567",
          email: isEmail(f.email) ? undefined : "Enter a valid email address",
          message: f.message.length < 10 ? "Tell us a little about your salon" : undefined,
        };
        setErrors(next);
        if (Object.values(next).some(Boolean)) return;
        setBusy(true);
        const { salonName, contactName, ...rest } = f;
        const { error } = await createClient()
          .from("enquiries")
          .insert({ ...rest, salon_name: salonName, contact_name: contactName });
        setBusy(false);
        if (error) return setFailed(problem(error));
        setSent(true);
      }}
    >
      <Field label="Salon name" error={errors.salonName}>
        <input name="salonName" maxLength={100} className={inputClass} />
      </Field>
      <Field label="Your name" error={errors.contactName}>
        <input name="contactName" maxLength={100} autoComplete="name" className={inputClass} />
      </Field>
      <Field label="Phone" error={errors.phone}>
        <input name="phone" type="tel" autoComplete="tel" placeholder="077 123 4567" className={inputClass} />
      </Field>
      <Field label="Email" error={errors.email}>
        <input name="email" type="email" maxLength={200} autoComplete="email" className={inputClass} />
      </Field>
      <Field label="City" className="sm:col-span-2">
        <select name="city" className={inputClass}>
          {CITIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      <Field label="About your salon" error={errors.message} className="sm:col-span-2">
        <textarea
          name="message"
          rows={3}
          maxLength={2000}
          placeholder="Services, team size, how you take bookings today"
          className={inputClass}
        />
      </Field>
      {failed && (
        <div className="sm:col-span-2">
          <FormError>{failed}</FormError>
        </div>
      )}
      <Button type="submit" size="lg" disabled={busy} className="sm:col-span-2 sm:justify-self-start">
        {busy ? "Sending…" : "Ask to join"}
      </Button>
    </form>
  );
}
