import Link from "next/link";
import type { ReactNode } from "react";

export const DashboardOverviewSection = ({
  title,
  href,
  children,
}: {
  title: string;
  href?: string;
  children: ReactNode;
}) => (
  <section className="min-w-0">
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 className="font-display text-2xl">{title}</h2>
      {href && (
        <Link href={href} className="text-sm font-medium text-rose underline-offset-4 hover:underline">
          View all
        </Link>
      )}
    </div>
    {children}
  </section>
);
