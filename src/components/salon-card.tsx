import Link from "next/link";
import { MapPin, Zap } from "lucide-react";
import { isInstant } from "@/lib/availability";
import { lkr } from "@/lib/format";
import type { SalonListing } from "@/lib/types";
import { Photo } from "./photo";
import { ButtonLink, Rating } from "./ui";

export const startingPrice = (s: { services: { price: number }[] }) =>
  (s.services.length ? Math.min(...s.services.map((x) => x.price)) : null);

export function SalonCard({ salon }: { salon: SalonListing }) {
  const from = startingPrice(salon);
  const shown = salon.services.slice(0, 3);
  const href = `/salons/${salon.id}`;
  return (
    <article className="card group flex flex-col overflow-hidden shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-lift">
      <Link href={href} tabIndex={-1} aria-hidden className="relative block aspect-[4/3] overflow-hidden bg-sand">
        <Photo
          src={salon.cover}
          alt=""
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
          className="transition-transform duration-700 group-hover:scale-105"
        />
        {salon.services.some(isInstant) && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium">
            <Zap className="size-3 fill-rose text-rose" /> Book haircuts now
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-xl leading-snug">{salon.name}</h3>
          <Rating value={salon.rating} count={salon.reviewCount} />
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
          <MapPin className="size-3.5 shrink-0" /> {salon.area}
          {!salon.area.includes(salon.city) && `, ${salon.city}`}
        </p>
        <p className="mb-5 mt-3 line-clamp-2 text-sm text-muted">
          {shown.length ? shown.map((s) => s.name).join(", ") : "Services coming soon"}
          {salon.services.length > 3 && ` and ${salon.services.length - 3} more`}
        </p>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-sm text-muted">
            {from !== null && (
              <>
                From <span className="font-semibold text-ink">{lkr(from)}</span>
              </>
            )}
          </p>
          <ButtonLink href={href} variant="soft" size="sm" aria-label={`View ${salon.name}`}>
            View Salon
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}
