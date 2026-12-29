"use client";

import { useDb } from "@/lib/store";
import { withNext } from "@/lib/viewer";
import { signOut } from "../session-sync";
import { Button, ButtonLink } from "../ui";

/** Asks for a login before paying. `onLeave` saves the choices so far, so they're back afterwards. */
export function GuestDetails({ next, onLeave }: { next: string; onLeave: () => void }) {
  const { session } = useDb();
  return (
    <div className="mt-6 rounded-3xl bg-blush/70 p-6">
      <h2 className="font-display text-2xl">Who is this booking for?</h2>
      <p className="mt-1 text-sm text-ink/75">
        {session
          ? "You're logged in as a salon or admin. Bookings need a customer account."
          : "Log in or sign up to continue. We'll keep your choices."}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        {session ? (
          <Button
            onClick={() => {
              onLeave();
              signOut(next);
            }}
          >
            Log out and continue
          </Button>
        ) : (
          <>
            <ButtonLink href={withNext("/login", next)} onClick={onLeave}>
              Login
            </ButtonLink>
            <ButtonLink href={withNext("/signup", next)} variant="secondary" onClick={onLeave}>
              Sign Up
            </ButtonLink>
          </>
        )}
      </div>
    </div>
  );
}
