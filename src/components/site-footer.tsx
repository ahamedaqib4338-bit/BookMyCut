import Link from "next/link";
import { CATEGORIES, CITIES } from "@/data/categories";
import { Logo } from "./logo";

const COLUMNS = [
  {
    title: "Discover",
    links: CATEGORIES.slice(0, 5).map((c) => ({ label: c.name, href: `/salons?category=${c.id}` })),
  },
  { title: "Locations", links: CITIES.map((c) => ({ label: `Salons in ${c}`, href: `/salons?city=${c}` })) },
  {
    title: "SalonConnect",
    links: [
      { label: "About us", href: "/about" },
      { label: "How it works", href: "/#how-it-works" },
      { label: "List your salon", href: "/register-salon" },
      { label: "Login", href: "/login" },
      { label: "Sign up", href: "/signup" },
    ],
  },
];

export const SiteFooter = () => (
  <footer className="mt-auto bg-ink text-white/70">
    <div className="wrap grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
      <div>
        <Logo light />
        <p className="mt-4 max-w-xs text-sm leading-relaxed">
          One place to discover, compare and book salons across Sri Lanka.
        </p>
      </div>
      {COLUMNS.map((col) => (
        <div key={col.title}>
          <h2 className="mb-4 text-sm font-semibold text-white">{col.title}</h2>
          <ul className="space-y-2.5 text-sm">
            {col.links.map((l) => (
              <li key={l.label}>
                <Link href={l.href} className="transition-colors hover:text-petal">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
    <div className="border-t border-white/10">
      <p className="wrap py-6 pr-32 text-xs">
        Demo prototype. Salons, people, reviews and payments are fictional. Photography from Unsplash.
      </p>
    </div>
  </footer>
);
