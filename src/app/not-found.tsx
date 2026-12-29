import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="wrap flex flex-1 flex-col items-center justify-center py-24 text-center">
      <Logo />
      <h1 className="mt-10 font-display text-5xl">We can&apos;t find that page</h1>
      <p className="mt-3 text-muted">The link may be old, or the address may have a typo.</p>
      <ButtonLink href="/salons" className="mt-8">
        Explore salons
      </ButtonLink>
    </main>
  );
}
