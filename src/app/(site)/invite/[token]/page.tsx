import type { Metadata } from "next";
import Link from "next/link";
import { AcceptInvitation, AuthShell, LogOutButton, SignUpForm } from "@/components/auth-forms";
import { ButtonLink } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { withNext } from "@/lib/viewer";

export const metadata: Metadata = {
  title: "Your invitation",
  robots: { index: false },
  referrer: "no-referrer", // the address holds the secret link
};

export default async function Page({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const supabase = await createClient();
  const [{ data, error }, viewer] = await Promise.all([
    supabase.rpc("invitation_details", { p_token: token }),
    getViewer(),
  ]);
  if (error) throw new Error(`Could not load the invitation: ${error.message}`);
  const invite = data[0];
  const here = `/invite/${token}`;

  if (!invite)
    return (
      <AuthShell title="This link no longer works" intro="It may have expired, been replaced or already been used.">
        <p className="text-muted">
          If you&apos;ve already created your login, just log in. Otherwise ask the SalonConnect team for a new link.
        </p>
        <ButtonLink href="/login" size="lg" className="mt-6 w-full">
          Login
        </ButtonLink>
      </AuthShell>
    );
  if (viewer && viewer.email.toLowerCase() === invite.email)
    return (
      <AuthShell title={invite.salon_name} intro={`You're logged in as ${viewer.email}.`}>
        <AcceptInvitation token={token} salon={invite.salon_name} />
      </AuthShell>
    );
  if (viewer)
    return (
      <AuthShell title={invite.salon_name} intro={`This invitation is for ${invite.email}.`}>
        <p className="mb-6 text-muted">You&apos;re logged in as {viewer.email}. Log out to use the invitation.</p>
        <LogOutButton to={here} />
      </AuthShell>
    );
  return (
    <AuthShell
      title={invite.salon_name}
      intro={
        <>
          Create your login to manage your salon. Already have one?{" "}
          <Link href={withNext("/login", here)} className="font-medium text-rose underline-offset-4 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <SignUpForm next={here} invite={{ email: invite.email, name: invite.owner_name }} />
    </AuthShell>
  );
}
