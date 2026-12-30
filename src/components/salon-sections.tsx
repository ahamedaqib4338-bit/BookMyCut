"use client";

import { Clock, Mail, MapPin, Phone, SearchX, Store } from "lucide-react";
import { useState } from "react";
import { categoryName } from "@/data/categories";
import { isInstant } from "@/lib/availability";
import { DAY_NAMES, formatDuration, formatTime, lkr } from "@/lib/format";
import { useDb, useReady } from "@/lib/store";
import type { Salon } from "@/lib/types";
import { Photo } from "./photo";
import { Avatar, ButtonLink, EmptyState, Modal, Rating } from "./ui";

/* Shared by the marketplace profile and each salon's own website. */

/** Finds a salon the visitor may see. Admins and its owner can preview one that isn't live. */
export function useVisibleSalon(id: string) {
  const ready = useReady();
  const { salons, session } = useDb();
  const salon = salons.find((s) => s.id === id);
  const live = salon?.status === "approved";
  const insider = session?.role === "admin" || (session?.role === "owner" && session.salonId === id);
  return {
    ready,
    salon: live || insider ? salon : undefined,
    preview: !!salon && !live && insider,
    bookable: live && salon.staff.some((s) => s.serviceIds.length),
  };
}

export const SalonUnavailable = ({ standalone }: { standalone?: boolean }) => (
  <div className="wrap py-20">
    <EmptyState
      icon={SearchX}
      title="This salon isn't available"
      action={!standalone && <ButtonLink href="/salons">Explore salons</ButtonLink>}
    >
      It may not be open for bookings yet, or the address may have a typo.
    </EmptyState>
  </div>
);

export const PreviewNote = () => (
  <p className="rounded-2xl bg-amber-50 px-5 py-3 text-sm text-amber-900">
    Preview only. Customers can&apos;t see this page until the salon is published.
  </p>
);

export function ServiceMenu({ salon, bookHref }: { salon: Salon; bookHref?: string }) {
  if (!salon.services.length)
    return (
      <EmptyState icon={Store} title="Services coming soon">
        This salon is still setting up its menu.
      </EmptyState>
    );
  return [...new Set(salon.services.map((s) => s.category))].map((cat) => (
    <div key={cat} className="mb-7 last:mb-0">
      <h3 className="text-sm font-semibold text-muted">{categoryName(cat)}</h3>
      <ul className="mt-1 divide-y divide-line">
        {salon.services
          .filter((s) => s.category === cat)
          .map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-5 py-5">
              <div>
                <p className="font-medium">{s.name}</p>
                <p className="mt-1 max-w-md text-sm text-muted">{s.description}</p>
                <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted">
                  <Clock className="size-3.5" /> {formatDuration(s.duration)}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-5">
                <span className="font-semibold tabular-nums">
                  {!isInstant(s) && <span className="font-normal text-muted">From </span>}
                  {lkr(s.price)}
                </span>
                {bookHref && (
                  <ButtonLink href={`${bookHref}?service=${s.id}`} variant={isInstant(s) ? "primary" : "soft"} size="sm" aria-label={`${isInstant(s) ? "Book" : "Send inquiry for"} ${s.name}`}>
                    {isInstant(s) ? "Book now" : "Send inquiry"}
                  </ButtonLink>
                )}
              </div>
            </li>
          ))}
      </ul>
    </div>
  ));
}

export const TeamList = ({ salon }: { salon: Salon }) => (
  <ul className="grid gap-4 sm:grid-cols-2">
    {salon.staff.map((m) => (
      <li key={m.id} className="card flex items-center gap-4 p-4">
        <Avatar name={m.name} className="size-14 text-lg" />
        <div>
          <p className="font-medium">{m.name}</p>
          <p className="text-sm text-muted">{m.title}</p>
        </div>
      </li>
    ))}
  </ul>
);

export function Gallery({ salon }: { salon: Salon }) {
  const [photo, setPhoto] = useState<string | null>(null);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {salon.gallery.map((src, i) => (
          <button
            key={src}
            type="button"
            aria-label={`Open photo ${i + 1} of ${salon.gallery.length}`}
            onClick={() => setPhoto(src)}
            className={`group relative aspect-square overflow-hidden rounded-2xl bg-sand ${i === 0 ? "col-span-2 row-span-2" : ""}`}
          >
            <Photo
              src={src}
              alt=""
              sizes={i === 0 ? "(max-width: 640px) 100vw, 780px" : "(max-width: 640px) 50vw, 390px"}
              className="transition-transform duration-500 group-hover:scale-105"
            />
          </button>
        ))}
      </div>
      {photo && (
        <Modal title={salon.name} wide onClose={() => setPhoto(null)}>
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand">
            <Photo src={photo} alt={`Photo from ${salon.name}`} sizes="768px" />
          </div>
        </Modal>
      )}
    </>
  );
}

export const ReviewList = ({ salon }: { salon: Salon }) =>
  salon.reviews.length ? (
    <ul className="divide-y divide-line">
      {salon.reviews.map((r) => (
        <li key={r.author} className="py-6 first:pt-0">
          <div className="flex items-center gap-3">
            <Avatar name={r.author} />
            <div className="flex-1">
              <p className="font-medium">{r.author}</p>
              <p className="text-sm text-muted">{r.service}</p>
            </div>
            <Rating value={r.rating} />
          </div>
          <p className="mt-3 max-w-2xl leading-relaxed">{r.text}</p>
        </li>
      ))}
    </ul>
  ) : (
    <p className="text-muted">No reviews yet. Be the first to visit.</p>
  );

export function HoursList({ salon }: { salon: Salon }) {
  const today = useReady() ? new Date().getDay() : -1;
  return (
    <dl className="space-y-2 text-sm">
      {[1, 2, 3, 4, 5, 6, 0].map((d) => {
        const h = salon.hours[d];
        return (
          <div key={d} className={`flex justify-between gap-4 ${d === today ? "font-semibold" : "text-muted"}`}>
            <dt>{DAY_NAMES[d]}</dt>
            <dd>{h.closed ? "Closed" : `${formatTime(h.open)} to ${formatTime(h.close)}`}</dd>
          </div>
        );
      })}
    </dl>
  );
}

export const ContactList = ({ salon }: { salon: Salon }) => (
  <ul className="space-y-2.5 text-sm text-muted">
    <li className="flex gap-2.5">
      <Phone className="size-4 shrink-0" />
      <a href={`tel:${salon.phone.replace(/\s/g, "")}`} className="underline-offset-4 hover:text-rose hover:underline">
        {salon.phone}
      </a>
    </li>
    <li className="flex gap-2.5 break-all">
      <Mail className="size-4 shrink-0" /> {salon.email}
    </li>
    <li className="flex gap-2.5">
      <MapPin className="size-4 shrink-0" /> {salon.address}
    </li>
  </ul>
);
