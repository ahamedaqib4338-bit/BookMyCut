import type { Metadata } from "next";
import "@fontsource-variable/instrument-sans";
import "@fontsource/marcellus";
import { DemoSwitcher } from "@/components/demo-switcher";
import { Toaster } from "@/components/toast";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SalonConnect | Book salons across Sri Lanka", template: "%s | SalonConnect" },
  description: "Discover salons in Colombo, Kandy, Negombo and Galle, compare prices and book a time that suits you.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className="antialiased">
      <body className="flex min-h-dvh flex-col font-sans">
        {children}
        <Toaster />
        <DemoSwitcher />
      </body>
    </html>
  );
}
