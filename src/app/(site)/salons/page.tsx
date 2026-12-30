import type { Metadata } from "next";
import { Suspense } from "react";
import { ExploreSalons } from "@/components/explore-salons";
import { Skeleton } from "@/components/ui";
import { getSalonListings } from "@/lib/salons";

export const metadata: Metadata = { title: "Explore salons" };

const Results = async () => <ExploreSalons salons={await getSalonListings()} />;

export default function SalonsPage() {
  return (
    <div className="wrap py-10 lg:py-14">
      <h1 className="font-display text-4xl sm:text-5xl">Explore salons</h1>
      <Suspense
        fallback={
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading salons">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-96" />
            ))}
          </div>
        }
      >
        <Results />
      </Suspense>
    </div>
  );
}
