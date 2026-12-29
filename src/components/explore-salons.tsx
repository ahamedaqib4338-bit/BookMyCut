"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, SearchX } from "lucide-react";
import { CATEGORIES, categoryName, CITIES } from "@/data/categories";
import { useDb } from "@/lib/store";
import { SalonCard, startingPrice } from "./salon-card";
import { Button, EmptyState, inputClass } from "./ui";

const SORTS = {
  rating: "Highest rated",
  popular: "Most reviewed",
  price: "Lowest price",
};

export function ExploreSalons() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const { salons } = useDb();

  const [q, setQ] = useState("");
  const city = params.get("city") ?? "";
  const category = params.get("category") ?? "";
  const sort = params.get("sort") ?? "rating";

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${path}?${next}`, { scroll: false });
  };

  const term = q.trim().toLowerCase();
  const results = salons
    .filter(
      (s) =>
        s.status === "approved" &&
        (!city || s.city === city) &&
        (!category || s.services.some((x) => x.category === category)) &&
        (!term ||
          [s.name, s.city, s.area, ...s.services.flatMap((x) => [x.name, categoryName(x.category)])].some((t) =>
            t.toLowerCase().includes(term),
          )),
    )
    .sort((a, b) =>
      sort === "price"
        ? (startingPrice(a) ?? Infinity) - (startingPrice(b) ?? Infinity)
        : sort === "popular"
          ? b.reviewCount - a.reviewCount
          : b.rating - a.rating,
    );

  return (
    <>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
        <label className="relative sm:col-span-2 lg:col-span-1">
          <span className="sr-only">Search by salon or service</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Try “balayage” or “Galle Fort”"
            className={`${inputClass} pl-11`}
          />
        </label>
        <select aria-label="Location" value={city} onChange={(e) => set("city", e.target.value)} className={inputClass}>
          <option value="">All locations</option>
          {CITIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Sort by" value={sort} onChange={(e) => set("sort", e.target.value)} className={inputClass}>
          {Object.entries(SORTS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {[{ id: "", name: "All services" }, ...CATEGORIES].map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={category === c.id}
            onClick={() => set("category", c.id)}
            className="min-h-10 shrink-0 rounded-full border border-line bg-white px-4 text-sm transition-colors hover:border-muted aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
          >
            {c.name}
          </button>
        ))}
      </div>

      <p className="mb-5 mt-8 text-sm text-muted" aria-live="polite">
        {results.length} {results.length === 1 ? "salon" : "salons"}
        {city && ` in ${city}`}
      </p>
      {results.length ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((s) => (
            <SalonCard key={s.id} salon={s} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={SearchX}
          title="No salons match those filters"
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQ("");
                router.replace(path, { scroll: false });
              }}
            >
              Clear filters
            </Button>
          }
        >
          Try another location or a broader service.
        </EmptyState>
      )}
    </>
  );
}
