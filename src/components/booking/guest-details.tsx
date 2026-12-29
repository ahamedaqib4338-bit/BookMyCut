"use client";

import { useState, type FormEvent } from "react";
import { signUpCustomer, switchRole } from "@/lib/actions";
import { isEmail, isPhone } from "@/lib/format";
import { useDb } from "@/lib/store";
import { Button, Field, FormError, inputClass, type Errors } from "../ui";

/** Lets someone finish a booking without leaving the flow and losing their choices. */
export function GuestDetails() {
  const { session } = useDb();
  const [errors, setErrors] = useState<Errors>({});

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const next: Errors = {
      name: f.name.trim().length < 2 ? "Enter your name" : undefined,
      email: isEmail(f.email) ? undefined : "Enter a valid email",
      phone: isPhone(f.phone) ? undefined : "Use a number like 077 123 4567",
    };
    if (!Object.values(next).some(Boolean)) {
      const result = signUpCustomer({ name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), city: "Colombo" });
      if (!result.ok) next.form = result.error;
    }
    setErrors(next);
  };

  return (
    <div className="mt-6 rounded-3xl bg-blush/70 p-6">
      <h2 className="font-display text-2xl">Who is this booking for?</h2>
      <p className="mt-1 text-sm text-ink/75">
        {session ? "You're signed in as a salon or admin. Bookings need a customer account." : "Add your details to continue."}
      </p>
      <form noValidate onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Full name" error={errors.name} className="sm:col-span-2">
          <input name="name" autoComplete="name" className={inputClass} />
        </Field>
        <Field label="Email" error={errors.email}>
          <input name="email" type="email" autoComplete="email" className={inputClass} />
        </Field>
        <Field label="Mobile number" error={errors.phone}>
          <input name="phone" type="tel" autoComplete="tel" placeholder="077 123 4567" className={inputClass} />
        </Field>
        <div className="space-y-4 sm:col-span-2">
          <FormError>{errors.form}</FormError>
          <div className="flex flex-wrap gap-3">
            <Button type="submit">Save my details</Button>
            <Button variant="secondary" onClick={() => switchRole("customer")}>
              Use demo customer (Nethmi)
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
