"use client";

import Image from "next/image";
import Link from "next/link";
import type { AuthError } from "@supabase/supabase-js";
import { MailCheck } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { CITIES } from "@/data/categories";
import { isEmail, isPhone } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { withNext } from "@/lib/viewer";
import { signOut } from "./session-sync";
import { toast } from "./toast";
import { Button, Field, FormError, inputClass, type Errors } from "./ui";

const values = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};
const hasErrors = (e: Errors) => Object.values(e).some(Boolean);
const checkEmail = (v: string) => (isEmail(v) ? undefined : "Enter a valid email address");
export const checkPassword = (v: string) => (v.length < 8 ? "Use at least 8 characters" : undefined);
const checkName = (v: string) => (v.trim().length < 2 ? "Enter your name" : undefined);

const MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match. Check them or reset your password.",
  email_not_confirmed: "Confirm your email first. Open the link we sent when you signed up.",
  email_address_invalid: "We can't use that email address. Check it for typos.",
  email_address_not_authorized: "We can't send email to that address yet. Please contact the SalonConnect team.",
  over_email_send_rate_limit: "Too many emails were sent recently. Wait an hour, then try again.",
  over_request_rate_limit: "Too many tries. Wait a few minutes, then try again.",
  weak_password: "That password is too easy to guess. Try a longer one.",
  same_password: "That's already your password. Choose a new one.",
  user_already_exists: "An account with this email already exists. Try logging in.",
  mfa_verification_failed: "That code didn't work. Enter the newest one from your app.",
  mfa_challenge_expired: "That took too long. Enter the newest code from your app.",
};
export const explain = (e: AuthError) =>
  MESSAGES[e.code ?? ""] ?? "Something went wrong. Check your connection and try again.";

/** A full page load, so nothing rendered for the previous login is reused. */
const open = (path: string) => window.location.assign(path);
const emailLink = (next: string | null) => window.location.origin + withNext("/auth/confirm", next);

export const AuthShell = ({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) => (
  <div className="wrap max-w-lg py-14 lg:py-20">
    <h1 className="font-display text-4xl sm:text-5xl">{title}</h1>
    {intro && <p className="mt-3 text-muted">{intro}</p>}
    <div className="card mt-8 p-6 shadow-card sm:p-8">{children}</div>
  </div>
);
const linkClass = "font-medium text-rose underline-offset-4 hover:underline";

const Submit = ({ busy, children }: { busy: boolean; children: ReactNode }) => (
  <Button type="submit" size="lg" className="w-full" disabled={busy}>
    {busy ? "Please wait…" : children}
  </Button>
);

/** Shown after anything that sends an email. */
const CheckEmail = ({ email, children }: { email: string; children: ReactNode }) => (
  <div role="status">
    <MailCheck className="size-9 text-emerald-700" />
    <h2 className="mt-4 font-display text-2xl">Check your email</h2>
    <p className="mt-2 text-muted">
      We sent a link to <span className="break-words font-medium text-ink">{email}</span>. {children}
    </p>
    <p className="mt-4 text-sm text-muted">Nothing after a few minutes? Look in your spam folder.</p>
  </div>
);

const NOTICES: Record<string, string> = {
  confirmed: "Your email is confirmed. Log in to continue.",
  deleted: "Your account has been deleted.",
  expired: "That link has expired or was already used. Log in, or sign up again to get a new one.",
};

export function LoginForm({ next, notice }: { next: string | null; notice?: string }) {
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState("");
  const [resent, setResent] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    const f = values(e);
    const problems: Errors = {
      email: checkEmail(f.email),
      password: f.password ? undefined : "Enter your password",
    };
    setErrors(problems);
    setUnconfirmed("");
    if (hasErrors(problems)) return;
    setBusy(true);
    const email = f.email.trim();
    const { error } = await createClient().auth.signInWithPassword({ email, password: f.password });
    if (!error) return open(withNext("/login", next)); // the server picks the right dashboard
    setBusy(false);
    if (error.code === "email_not_confirmed") setUnconfirmed(email);
    setErrors({ form: explain(error) });
  };

  const resend = async () => {
    const { error } = await createClient().auth.resend({
      type: "signup",
      email: unconfirmed,
      options: { emailRedirectTo: emailLink(next) },
    });
    if (error) setErrors({ form: explain(error) });
    else setResent(true);
  };

  return (
    <AuthShell
      title="Welcome back"
      intro={
        <>
          New here?{" "}
          <Link href={withNext("/signup", next)} className={linkClass}>
            Create an account
          </Link>
        </>
      }
    >
      {resent ? (
        <CheckEmail email={unconfirmed}>Open it to confirm your address.</CheckEmail>
      ) : (
        <form noValidate className="space-y-5" onSubmit={submit}>
          {notice && NOTICES[notice] && (
            <p role="status" className="rounded-xl bg-blush px-4 py-3 text-sm">
              {NOTICES[notice]}
            </p>
          )}
          <Field label="Email" error={errors.email}>
            <input name="email" type="email" autoComplete="username" className={inputClass} />
          </Field>
          <Field label="Password" error={errors.password}>
            <input name="password" type="password" autoComplete="current-password" className={inputClass} />
          </Field>
          <FormError>{errors.form}</FormError>
          {unconfirmed && (
            <Button variant="secondary" className="w-full" onClick={resend}>
              Send the link again
            </Button>
          )}
          <Submit busy={busy}>Login</Submit>
          <Link href="/forgot-password" className={`block text-center text-sm ${linkClass}`}>
            Forgot your password?
          </Link>
        </form>
      )}
    </AuthShell>
  );
}

export function SignUpForm({ next, invite }: { next: string | null; invite?: { email: string; name: string } }) {
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    const f = values(e);
    const email = invite?.email ?? f.email.trim();
    const problems: Errors = {
      name: checkName(f.name),
      email: checkEmail(email),
      phone: invite || isPhone(f.phone) ? undefined : "Use a Sri Lankan number like 077 123 4567",
      password: checkPassword(f.password),
    };
    setErrors(problems);
    if (hasErrors(problems)) return;
    setBusy(true);
    const { data, error } = await createClient().auth.signUp({
      email,
      password: f.password,
      options: {
        data: { name: f.name.trim(), phone: f.phone?.trim() ?? "", city: f.city ?? "" },
        emailRedirectTo: emailLink(next),
      },
    });
    if (data.session) return open(next ?? "/login");
    setBusy(false);
    if (error) setErrors({ form: explain(error) });
    else setSentTo(email);
  };

  if (sentTo)
    return (
      <CheckEmail email={sentTo}>
        Open it to finish creating your account. Already have one with this email?{" "}
        <Link href={withNext("/login", next)} className={linkClass}>
          Log in
        </Link>{" "}
        instead.
      </CheckEmail>
    );

  return (
    <form noValidate className="space-y-5" onSubmit={submit}>
      <Field label="Full name" error={errors.name}>
        <input name="name" autoComplete="name" defaultValue={invite?.name} className={inputClass} />
      </Field>
      {invite ? (
        <Field label="Email" hint="Your invitation works with this address only.">
          <input
            value={invite.email}
            readOnly
            autoComplete="username"
            className={`${inputClass} bg-sand/60 text-muted`}
          />
        </Field>
      ) : (
        <>
          <Field label="Email" error={errors.email}>
            <input name="email" type="email" autoComplete="username" className={inputClass} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Mobile number" error={errors.phone}>
              <input name="phone" type="tel" autoComplete="tel" placeholder="077 123 4567" className={inputClass} />
            </Field>
            <Field label="City">
              <select name="city" className={inputClass}>
                {CITIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>
        </>
      )}
      <Field label="Password" error={errors.password} hint="At least 8 characters.">
        <input name="password" type="password" autoComplete="new-password" className={inputClass} />
      </Field>
      <FormError>{errors.form}</FormError>
      <Submit busy={busy}>{invite ? "Create my login" : "Sign Up"}</Submit>
    </form>
  );
}

export function ForgotPasswordForm({ badLink }: { badLink: boolean }) {
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");
  return (
    <AuthShell title="Reset your password" intro="Enter your email and we'll send you a link to choose a new one.">
      {sentTo ? (
        <CheckEmail email={sentTo}>If there&apos;s an account, open the link in this same browser.</CheckEmail>
      ) : (
        <form
          noValidate
          className="space-y-5"
          onSubmit={async (e) => {
            const email = values(e).email.trim();
            const problems: Errors = { email: checkEmail(email) };
            setErrors(problems);
            if (hasErrors(problems)) return;
            setBusy(true);
            const { error } = await createClient().auth.resetPasswordForEmail(email, {
              redirectTo: emailLink("/reset-password"),
            });
            setBusy(false);
            if (error) setErrors({ form: explain(error) });
            else setSentTo(email);
          }}
        >
          {badLink && (
            <p role="status" className="rounded-xl bg-blush px-4 py-3 text-sm">
              That reset link didn&apos;t work. Links expire, and only open in the browser that asked for them. Request a
              new one here.
            </p>
          )}
          <Field label="Email" error={errors.email}>
            <input name="email" type="email" autoComplete="username" className={inputClass} />
          </Field>
          <FormError>{errors.form}</FormError>
          <Submit busy={busy}>Send reset link</Submit>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordForm({ email }: { email: string }) {
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  return (
    <AuthShell title="Choose a new password" intro={`For ${email}`}>
      <form
        noValidate
        className="space-y-5"
        onSubmit={async (e) => {
          const f = values(e);
          const problems: Errors = {
            password: checkPassword(f.password),
            again: f.password === f.again ? undefined : "The two passwords don't match",
          };
          setErrors(problems);
          if (hasErrors(problems)) return;
          setBusy(true);
          const { error } = await createClient().auth.updateUser({ password: f.password });
          if (!error) {
            toast("Password changed");
            return open("/login");
          }
          setBusy(false);
          setErrors({ form: explain(error) });
        }}
      >
        <Field label="New password" error={errors.password} hint="At least 8 characters.">
          <input name="password" type="password" autoComplete="new-password" className={inputClass} />
        </Field>
        <Field label="New password again" error={errors.again}>
          <input name="again" type="password" autoComplete="new-password" className={inputClass} />
        </Field>
        <FormError>{errors.form}</FormError>
        <Submit busy={busy}>Save new password</Submit>
      </form>
    </AuthShell>
  );
}

/** Administrators enter a code from an authenticator app at every login. The first time, they connect the app. */
export function CodeForm({ factorId, next }: { factorId: string | null; next: string | null }) {
  const [setup, setSetup] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const id = factorId ?? setup?.id;

  const connect = async () => {
    setBusy(true);
    setError("");
    const { mfa } = createClient().auth;
    // Clear any half-finished attempt, or its name clashes with this one.
    const { data: existing } = await mfa.listFactors();
    for (const f of existing?.all ?? []) if (f.status === "unverified") await mfa.unenroll({ factorId: f.id });
    const { data, error } = await mfa.enroll({ factorType: "totp", issuer: "SalonConnect", friendlyName: "Admin" });
    setBusy(false);
    if (error) setError(explain(error));
    else setSetup({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };

  const verify = async (e: FormEvent<HTMLFormElement>) => {
    const code = values(e).code.replace(/\D/g, "");
    if (code.length !== 6) return setError("Enter the 6 digits from your app.");
    setBusy(true);
    setError("");
    const { error } = await createClient().auth.mfa.challengeAndVerify({ factorId: id!, code });
    if (!error) return open(withNext("/login", next));
    setBusy(false);
    setError(explain(error));
  };

  return (
    <AuthShell
      title={factorId ? "Enter your code" : "Protect your admin login"}
      intro={
        factorId
          ? "Open your authenticator app and enter the 6 digits for SalonConnect."
          : "Admin accounts need a second step. You'll use an app such as Google Authenticator each time you log in."
      }
    >
      {!id ? (
        <div className="space-y-5">
          <p className="text-muted">Install the app on your phone first, then connect it here.</p>
          <FormError>{error}</FormError>
          <Button size="lg" className="w-full" disabled={busy} onClick={connect}>
            {busy ? "Please wait…" : "Show the QR code"}
          </Button>
        </div>
      ) : (
        <form noValidate className="space-y-5" onSubmit={verify}>
          {setup && (
            <div>
              <p className="text-sm text-muted">Scan this in the app. You won&apos;t be shown it again.</p>
              <Image
                src={setup.qr}
                alt="QR code for your authenticator app"
                width={200}
                height={200}
                unoptimized
                className="mx-auto my-4 rounded-xl bg-white p-2"
              />
              <p className="text-sm text-muted">Can&apos;t scan it? Enter this key instead:</p>
              <p className="mt-1 break-all font-mono text-sm">{setup.secret}</p>
            </div>
          )}
          <Field label="6-digit code">
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              className={`${inputClass} tracking-[0.3em] tabular-nums`}
            />
          </Field>
          <FormError>{error}</FormError>
          <Submit busy={busy}>{factorId ? "Continue" : "Connect and continue"}</Submit>
        </form>
      )}
      <Button variant="ghost" size="sm" className="mt-5 w-full" onClick={() => signOut()}>
        Log out
      </Button>
    </AuthShell>
  );
}

export function AcceptInvitation({ token, salon }: { token: string; salon: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-5">
      <p className="text-muted">Your account is ready. Connect it to {salon} to manage bookings, services and staff.</p>
      <FormError>{error}</FormError>
      <Button
        size="lg"
        className="w-full"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const { error } = await createClient().rpc("accept_invitation", { p_token: token });
          if (!error) return open("/owner");
          setBusy(false);
          setError(error.code === "P0001" ? error.message : "Something went wrong. Check your connection and try again.");
        }}
      >
        {busy ? "Please wait…" : "Open my dashboard"}
      </Button>
    </div>
  );
}

export const LogOutButton = ({ to }: { to: string }) => (
  <Button size="lg" className="w-full" onClick={() => signOut(to)}>
    Log out
  </Button>
);
