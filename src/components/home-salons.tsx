"use client";

import Link from "next/link";
import { useDb } from "@/lib/store";
import { lkr } from "@/lib/format";
import { Photo } from "./photo";
import { SalonCard, startingPrice } from "./salon-card";
import { Rating } from "./ui";

const useLiveSalons = () => useDb().salons.filter((s) => s.status === "approved");

export const FeaturedSalons = () => (
  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
    {useLiveSalons()
      .filter((s) => s.featured)
      .slice(0, 6)
      .map((s) => (
        <SalonCard key={s.id} salon={s} />
      ))}
  </div>
);

export const PopularSalons = () => (
  <ol className="grid gap-x-10 md:grid-cols-2">
    {useLiveSalons()
      .sort((a, b) => b.reviewCount - a.reviewCount)
      .slice(0, 6)
      .map((s) => {
        const from = startingPrice(s);
        return (
          <li key={s.id} className="min-w-0 border-t border-line">
            <Link href={`/salons/${s.id}`} className="group flex items-center gap-4 py-4 sm:gap-5">
              <span className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-sand">
                <Photo src={s.cover} alt="" sizes="80px" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-xl transition-colors group-hover:text-rose">
                  {s.name}
                </span>
                <span className="block text-sm text-muted">{s.city}</span>
              </span>
              <span className="text-right">
                <Rating value={s.rating} count={s.reviewCount} />
                {from !== null && <span className="block text-sm text-muted">From {lkr(from)}</span>}
              </span>
            </Link>
          </li>
        );
      })}
  </ol>
);
