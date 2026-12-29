import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell, SignUpForm } from "@/components/auth-forms";
import { getViewer } from "@/lib/auth";
import { safeNext, withNext } from "@/lib/viewer";

export const metadata: Metadata = { title: "Sign up" };

export default async function Page({ searchParams }: PageProps<"/signup">) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(withNext("/login", next));
  return (
    <AuthShell
      title="Create your account"
      intro={
        <>
          Own a salon?{" "}
          <Link href="/for-salons" className="font-medium text-rose underline-offset-4 hover:underline">
            Ask to join
          </Link>
        </>
      }
    >
      <SignUpForm next={next} />
    </AuthShell>
  );
}
