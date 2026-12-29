"use client";

import { CalendarHeart, Clock, Mail, MapPin, Phone, SearchX, Store, Zap } from "lucide-react";
import { useState } from "react";
import { categoryName } from "@/data/categories";
import { DAY_NAMES, formatDuration, formatTime, lkr } from "@/lib/format";
import { useDb, useReady } from "@/lib/store";
import { Photo } from "./photo";
import { startingPrice } from "./salon-card";
import { Avatar, ButtonLink, EmptyState, Modal, PageSkeleton, Rating } from "./ui";

export const SalonUnavailable = () => (
  <div className="wrap py-20">
    <EmptyState
      icon={SearchX}
      title="This salon isn't available"
      action={<ButtonLink href="/salons">Explore salons</ButtonLink>}
    >
      It may still be waiting for approval, or it has been taken off SalonConnect.
    </EmptyState>
  </div>
);

export function SalonProfile({ id }: { id: string }) {
  const ready = useReady();
  const { salons, session } = useDb();
  const [photo, setPhoto] = useState<string | null>(null);
  const salon = salons.find((s) => s.id === id);
  const preview =
    session?.role === "admin" || (session?.role === "owner" && session.salonId === id) ? salon?.status !== "approved" : false;

  if (!salon && !ready) return <PageSkeleton />;
  if (!salon || (salon.status !== "approved" && !preview)) return ready ? <SalonUnavailable /> : <PageSkeleton />;

  const today = ready ? new Date().getDay() : -1;
  const from = startingPrice(salon);
  const bookHref = `/salons/${salon.id}/book`;
  const bookable = salon.status === "approved" && salon.staff.some((s) => s.serviceIds.length);
  const categories = [...new Set(salon.services.map((s) => s.category))];

  return (
    <div className="wrap pb-20 pt-5">
      {preview && (
        <p className="mb-4 rounded-2xl bg-amber-50 px-5 py-3 text-sm text-amber-900">
          Preview only. Customers can&apos;t see this page until the salon is approved.
        </p>
      )}
      <div className="grid gap-3 lg:h-[27rem] lg:grid-cols-[2fr_1fr]">
        <div className="relative h-64 overflow-hidden rounded-3xl bg-sand sm:h-96 lg:h-auto">
          <Photo src={salon.cover} alt={`Inside ${salon.name}`} sizes="(max-width: 1024px) 100vw, 800px" preload />
        </div>
        <div className="hidden grid-rows-2 gap-3 lg:grid">
          {salon.gallery.slice(0, 2).map((src) => (
            <div key={src} className="relative overflow-hidden rounded-3xl bg-sand">
              <Photo src={src} alt="" sizes="400px" />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-8 grid gap-12 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
            <Rating value={salon.rating} count={salon.reviewCount} />
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" /> {salon.address}
            </span>
          </div>
          <h1 className="mt-3 font-display text-4xl sm:text-5xl">{salon.name}</h1>
          <p className="mt-2 text-lg text-rose">{salon.tagline}</p>
          <p className="mt-5 max-w-2xl leading-relaxed text-muted">{salon.description}</p>
          {bookable && (
            <ButtonLink href={bookHref} size="lg" className="mt-7 w-full lg:hidden">
              Book Appointment
            </ButtonLink>
          )}

          <section className="mt-14" aria-labelledby="services">
            <h2 id="services" className="font-display text-3xl">
              Services
            </h2>
            {!salon.services.length && (
              <div className="mt-6">
                <EmptyState icon={Store} title="Services coming soon">
                  This salon is still setting up its menu.
                </EmptyState>
              </div>
            )}
            {categories.map((cat) => (
              <div key={cat} className="mt-7">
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
                          <span className="font-semibold tabular-nums">{lkr(s.price)}</span>
                          {bookable && (
                            <ButtonLink
                              href={`${bookHref}?service=${s.id}`}
                              variant="soft"
                              size="sm"
                              aria-label={`Book ${s.name}`}
                            >
                              Book
                            </ButtonLink>
                          )}
                        </div>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </section>

          {salon.staff.length > 0 && (
            <section className="mt-14" aria-labelledby="team">
              <h2 id="team" className="font-display text-3xl">
                Meet the team
              </h2>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2">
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
            </section>
          )}

          {salon.gallery.length > 0 && (
            <section className="mt-14" aria-labelledby="gallery">
              <h2 id="gallery" className="font-display text-3xl">
                Gallery
              </h2>
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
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
                      sizes={i === 0 ? "(max-width: 640px) 100vw, 520px" : "(max-width: 640px) 50vw, 260px"}
                      className="transition-transform duration-500 group-hover:scale-105"
                    />
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="mt-14" aria-labelledby="reviews">
            <h2 id="reviews" className="font-display text-3xl">
              Reviews
            </h2>
            {salon.reviews.length ? (
              <ul className="mt-6 divide-y divide-line">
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
              <p className="mt-4 text-muted">No reviews yet. Be the first to visit.</p>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6 shadow-card">
            {from !== null && (
              <p className="text-sm text-muted">
                From <span className="font-display text-3xl text-ink">{lkr(from)}</span>
              </p>
            )}
            {bookable ? (
              <ButtonLink href={bookHref} size="lg" className="mt-5 w-full">
                Book Appointment
              </ButtonLink>
            ) : (
              <p className="mt-3 text-sm text-muted">Online booking isn&apos;t open yet.</p>
            )}
            <p className="mt-4 flex gap-2 text-sm text-muted">
              {salon.bookingMode === "auto" ? (
                <>
                  <Zap className="size-4 shrink-0 text-rose" /> Instant confirmation available
                </>
              ) : (
                <>
                  <CalendarHeart className="size-4 shrink-0 text-rose" /> The salon approves each booking
                </>
              )}
            </p>

            <h2 className="mt-6 border-t border-line pt-6 font-display text-xl">Opening hours</h2>
            <dl className="mt-3 space-y-2 text-sm">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const h = salon.hours[d];
                return (
                  <div key={d} className={`flex justify-between ${d === today ? "font-semibold" : "text-muted"}`}>
                    <dt>{DAY_NAMES[d]}</dt>
                    <dd>{h.closed ? "Closed" : `${formatTime(h.open)} to ${formatTime(h.close)}`}</dd>
                  </div>
                );
              })}
            </dl>

            <h2 className="mt-6 border-t border-line pt-6 font-display text-xl">Contact</h2>
            <ul className="mt-3 space-y-2.5 text-sm text-muted">
              <li className="flex gap-2.5">
                <Phone className="size-4 shrink-0" /> {salon.phone}
              </li>
              <li className="flex gap-2.5 break-all">
                <Mail className="size-4 shrink-0" /> {salon.email}
              </li>
              <li className="flex gap-2.5">
                <MapPin className="size-4 shrink-0" /> {salon.address}
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {photo && (
        <Modal title={salon.name} wide onClose={() => setPhoto(null)}>
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand">
            <Photo src={photo} alt={`Photo from ${salon.name}`} sizes="768px" />
          </div>
        </Modal>
      )}
    </div>
  );
}
