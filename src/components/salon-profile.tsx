"use client";

import { ArrowUpRight, CalendarHeart, MapPin, Zap } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { lkr } from "@/lib/format";
import { Photo } from "./photo";
import { startingPrice } from "./salon-card";
import {
  ContactList,
  Gallery,
  HoursList,
  PreviewNote,
  ReviewList,
  SalonUnavailable,
  ServiceMenu,
  TeamList,
  useVisibleSalon,
} from "./salon-sections";
import { ButtonLink, PageSkeleton, Rating } from "./ui";

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-14">
    <h2 className="mb-6 font-display text-3xl">{title}</h2>
    {children}
  </section>
);

/** The marketplace listing. The salon's own branded site is SalonSite. */
export function SalonProfile({ id }: { id: string }) {
  const { ready, salon, preview, bookable } = useVisibleSalon(id);
  if (!salon) return ready ? <SalonUnavailable /> : <PageSkeleton />;

  const from = startingPrice(salon);
  const bookHref = `/salons/${salon.id}/book`;

  return (
    <div className="wrap pb-20 pt-5">
      {preview && (
        <div className="mb-4">
          <PreviewNote />
        </div>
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
          <Section title="Services">
            <ServiceMenu salon={salon} bookHref={bookable ? bookHref : undefined} />
          </Section>
          {salon.staff.length > 0 && (
            <Section title="Meet the team">
              <TeamList salon={salon} />
            </Section>
          )}
          {salon.gallery.length > 0 && (
            <Section title="Gallery">
              <Gallery salon={salon} />
            </Section>
          )}
          <Section title="Reviews">
            <ReviewList salon={salon} />
          </Section>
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
            <h2 className="mb-3 mt-6 border-t border-line pt-6 font-display text-xl">Opening hours</h2>
            <HoursList salon={salon} />
            <h2 className="mb-3 mt-6 border-t border-line pt-6 font-display text-xl">Contact</h2>
            <ContactList salon={salon} />
            <Link
              href={`/s/${salon.id}`}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-rose underline-offset-4 hover:underline"
            >
              Visit salon website <ArrowUpRight className="size-4" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
