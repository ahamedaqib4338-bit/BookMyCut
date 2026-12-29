"use client";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui";

export default function ErrorPage() {
  return (
    <main className="wrap flex flex-1 flex-col items-center justify-center py-24 text-center">
      <Logo />
      <h1 className="mt-10 font-display text-4xl">Something went wrong</h1>
      <p className="mt-3 text-muted">We couldn&apos;t load this page. Check your connection and try again.</p>
      <Button className="mt-8" onClick={() => window.location.reload()}>
        Try again
      </Button>
    </main>
  );
}
