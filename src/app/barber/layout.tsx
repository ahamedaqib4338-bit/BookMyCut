import type { Metadata } from "next";
import { PracticeShell } from "@/components/owner/practice-shell";

export const metadata: Metadata = { title: "Barber practice", robots: { index: false } };

export default function Layout({ children }: LayoutProps<"/barber">) {
  return <PracticeShell>{children}</PracticeShell>;
}
