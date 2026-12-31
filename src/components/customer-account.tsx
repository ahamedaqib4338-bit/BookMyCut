"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { forgetCustomer } from "@/lib/actions";
import { createClient } from "@/lib/supabase/client";
import type { Customer } from "@/lib/types";
import { checkPassword, explain } from "./auth-forms";
import { signOut } from "./session-sync";
import { toast } from "./toast";
import { Button, Field, FormError, inputClass, Modal, type Errors } from "./ui";

/** Password and account deletion, shown under the customer's details. */
export function AccountSettings({ customer }: { customer: Customer }) {
  const [open, setOpen] = useState<"password" | "delete" | null>(null);
  const close = () => setOpen(null);
  return (
    <div className="mt-4 flex flex-col items-start gap-3 text-sm">
      <button type="button" className="text-rose underline-offset-4 hover:underline" onClick={() => setOpen("password")}>
        Change password
      </button>
      <button type="button" className="text-red-700 underline-offset-4 hover:underline" onClick={() => setOpen("delete")}>
        Delete account
      </button>
      {open === "password" && <ChangePassword email={customer.email} onClose={close} />}
      {open === "delete" && <DeleteAccount customer={customer} onClose={close} />}
    </div>
  );
}

const fields = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};

/** Logging in again proves it's really them, not someone at an unattended computer. */
async function confirmPassword(email: string, password: string): Promise<Errors | null> {
  if (!password) return { current: "Enter your password" };
  const { error } = await createClient().auth.signInWithPassword({ email, password });
  if (!error) return null;
  return error.code === "invalid_credentials" ? { current: "That password isn't right" } : { form: explain(error) };
}

const CurrentPassword = ({ email, label, error }: { email: string; label: string; error?: string }) => (
  <>
    {/* Tells password managers which login this is. */}
    <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
    <Field label={label} error={error}>
      <input name="current" type="password" autoComplete="current-password" className={inputClass} />
    </Field>
  </>
);

function ChangePassword({ email, onClose }: { email: string; onClose: () => void }) {
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    const f = fields(e);
    const problems: Errors = {
      current: f.current ? undefined : "Enter your password",
      password: checkPassword(f.password),
      again: f.password === f.again ? undefined : "The two passwords don't match",
    };
    setErrors(problems);
    if (Object.values(problems).some(Boolean)) return;
    setBusy(true);
    const wrong = await confirmPassword(email, f.current);
    if (wrong) {
      setBusy(false);
      return setErrors(wrong);
    }
    const { auth } = createClient();
    const { error } = await auth.updateUser({ password: f.password });
    if (error) {
      setBusy(false);
      return setErrors({ form: explain(error) });
    }
    const others = await auth.signOut({ scope: "others" });
    toast(others.error ? "Password changed" : "Password changed. Other devices were logged out.");
    onClose();
  };

  return (
    <Modal title="Change password" onClose={onClose}>
      <form noValidate className="space-y-5" onSubmit={submit}>
        <CurrentPassword email={email} label="Current password" error={errors.current} />
        <Field label="New password" error={errors.password} hint="At least 8 characters.">
          <input name="password" type="password" autoComplete="new-password" className={inputClass} />
        </Field>
        <Field label="New password again" error={errors.again}>
          <input name="again" type="password" autoComplete="new-password" className={inputClass} />
        </Field>
        <FormError>{errors.form}</FormError>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/forgot-password" className="text-sm text-rose underline-offset-4 hover:underline">
            Forgot your password?
          </Link>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Change password"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteAccount({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    const f = fields(e);
    setErrors({});
    setBusy(true);
    const wrong = await confirmPassword(customer.email, f.current);
    if (wrong) {
      setBusy(false);
      return setErrors(wrong);
    }
    const { error } = await createClient().rpc("delete_my_account");
    if (error) {
      setBusy(false);
      return setErrors({
        form: error.code === "P0001" ? error.message : "We couldn't delete your account. Check your connection and try again.",
      });
    }
    forgetCustomer(customer.id);
    await signOut("/login?notice=deleted");
  };

  return (
    <Modal title="Delete your account?" onClose={onClose}>
      <p className="mb-5 text-muted">
        This removes your login, name, mobile number, city and messages, and cancels your upcoming appointments. Salons keep a record
        of past visits without your name. It can&apos;t be undone.
      </p>
      <form noValidate className="space-y-5" onSubmit={submit}>
        <CurrentPassword email={customer.email} label="Your password" error={errors.current} />
        <FormError>{errors.form}</FormError>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            Keep my account
          </Button>
          <Button type="submit" variant="danger" disabled={busy}>
            {busy ? "Deleting…" : "Delete account"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
