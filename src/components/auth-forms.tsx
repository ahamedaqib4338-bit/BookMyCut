"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { CITIES } from "@/data/categories";
import { ADMIN_EMAIL } from "@/data/seed";
import { HOME, login, signUpCustomer } from "@/lib/actions";
import { isEmail, isPhone } from "@/lib/format";
import { toast } from "./toast";
import { Button, Field, FormError, inputClass, type Errors } from "./ui";

const values = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};
const hasErrors = (e: Errors) => Object.values(e).some(Boolean);
const min = (v: string, n: number, message: string) => (v.trim().length < n ? message : undefined);
const checks = {
  email: (v: string) => (isEmail(v) ? undefined : "Enter a valid email address"),
  phone: (v: string) => (isPhone(v) ? undefined : "Use a Sri Lankan number like 077 123 4567"),
  password: (v: string) => min(v, 6, "Use at least 6 characters"),
};

const CitySelect = () => (
  <select name="city" className={inputClass}>
    {CITIES.map((c) => (
      <option key={c}>{c}</option>
    ))}
  </select>
);

const Shell = ({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) => (
  <div className="wrap max-w-lg py-14 lg:py-20">
    <h1 className="font-display text-4xl sm:text-5xl">{title}</h1>
    <p className="mt-3 text-muted">{intro}</p>
    <div className="card mt-8 p-6 shadow-card sm:p-8">{children}</div>
  </div>
);
const linkClass = "font-medium text-rose underline-offset-4 hover:underline";

const DEMO = [
  { label: "Customer", email: "nethmi@salonconnect.demo" },
  { label: "Salon owner", email: "sandali@salonconnect.demo" },
  { label: "Administrator", email: ADMIN_EMAIL },
];

export function LoginForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});

  const signIn = (email: string) => {
    const result = login(email);
    if (result.ok) router.push(HOME[result.value]);
    else setErrors({ form: result.error });
  };

  return (
    <Shell
      title="Welcome back"
      intro={
        <>
          New here?{" "}
          <Link href="/signup" className={linkClass}>
            Create an account
          </Link>
        </>
      }
    >
      <form
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          const f = values(e);
          const next: Errors = { email: checks.email(f.email), password: checks.password(f.password) };
          setErrors(next);
          if (!hasErrors(next)) signIn(f.email);
        }}
      >
        <Field label="Email" error={errors.email}>
          <input name="email" type="email" autoComplete="off" className={inputClass} />
        </Field>
        <Field
          label="Password"
          error={errors.password}
          hint="Demo sign-in: any 6 or more characters will work. Don't use a real password."
        >
          <input name="password" type="password" autoComplete="off" className={inputClass} />
        </Field>
        <FormError>{errors.form}</FormError>
        <Button type="submit" size="lg" className="w-full">
          Login
        </Button>
      </form>
      <div className="mt-8 border-t border-line pt-6">
        <h2 className="text-sm font-medium">Or open a demo account</h2>
        <ul className="mt-3 space-y-2">
          {DEMO.map((d) => (
            <li key={d.email}>
              <button
                type="button"
                onClick={() => signIn(d.email)}
                className="group flex w-full items-center justify-between gap-3 rounded-xl bg-sand/70 px-4 py-3 text-left transition-colors hover:bg-blush"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{d.label}</span>
                  <span className="block truncate text-sm text-muted">{d.email}</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-rose transition-transform group-hover:translate-x-1" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  );
}

export function SignUpForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  return (
    <Shell
      title="Create your account"
      intro={
        <>
          Own a salon?{" "}
          <Link href="/for-salons" className={linkClass}>
            Ask to join
          </Link>
        </>
      }
    >
      <form
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          const f = values(e);
          const next: Errors = {
            name: min(f.name, 2, "Enter your name"),
            email: checks.email(f.email),
            phone: checks.phone(f.phone),
            password: checks.password(f.password),
          };
          if (!hasErrors(next)) {
            const result = signUpCustomer({
              name: f.name.trim(),
              email: f.email.trim(),
              phone: f.phone.trim(),
              city: f.city,
            });
            if (result.ok) {
              toast(`Welcome, ${f.name.trim().split(" ")[0]}`);
              return router.push("/account");
            }
            next.form = result.error;
          }
          setErrors(next);
        }}
      >
        <Field label="Full name" error={errors.name}>
          <input name="name" autoComplete="name" className={inputClass} />
        </Field>
        <Field label="Email" error={errors.email}>
          <input name="email" type="email" autoComplete="email" className={inputClass} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Mobile number" error={errors.phone}>
            <input name="phone" type="tel" autoComplete="tel" placeholder="077 123 4567" className={inputClass} />
          </Field>
          <Field label="City">
            <CitySelect />
          </Field>
        </div>
        <Field
          label="Password"
          error={errors.password}
          hint="This is a demo and passwords aren't saved. Don't use a real one."
        >
          <input name="password" type="password" autoComplete="off" className={inputClass} />
        </Field>
        <FormError>{errors.form}</FormError>
        <Button type="submit" size="lg" className="w-full">
          Sign Up
        </Button>
      </form>
    </Shell>
  );
}
