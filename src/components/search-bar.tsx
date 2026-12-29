"use client";

import { useRouter } from "next/navigation";
import { MapPin, Scissors, Search } from "lucide-react";
import { CATEGORIES, CITIES } from "@/data/categories";
import { Button } from "./ui";

const selectClass = "w-full bg-transparent py-0.5 text-base font-medium text-ink focus:outline-none";
const boxClass =
  "flex flex-1 items-center gap-3 rounded-2xl px-4 py-3 transition-colors focus-within:bg-sand hover:bg-sand";

export function SearchBar() {
  const router = useRouter();
  return (
    <form
      className="flex flex-col gap-1 rounded-3xl border border-line bg-white p-2 shadow-lift md:flex-row md:items-center"
      onSubmit={(e) => {
        e.preventDefault();
        const query = new URLSearchParams();
        for (const [k, v] of new FormData(e.currentTarget)) if (v) query.set(k, String(v));
        router.push(`/salons?${query}`);
      }}
    >
      <label className={boxClass}>
        <MapPin className="size-5 shrink-0 text-rose" />
        <span className="flex-1">
          <span className="block text-xs text-muted">Location</span>
          <select name="city" className={selectClass}>
            <option value="">All of Sri Lanka</option>
            {CITIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </span>
      </label>
      <span className="hidden h-10 w-px bg-line md:block" />
      <label className={boxClass}>
        <Scissors className="size-5 shrink-0 text-rose" />
        <span className="flex-1">
          <span className="block text-xs text-muted">Service</span>
          <select name="category" className={selectClass}>
            <option value="">Any service</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </span>
      </label>
      <Button type="submit" size="lg" className="md:mr-1">
        <Search className="size-5" /> Search
      </Button>
    </form>
  );
}
