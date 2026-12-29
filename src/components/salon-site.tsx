"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { themeStyle } from "@/data/themes";
import { useDb } from "@/lib/store";
import type { Salon } from "@/lib/types";
import { Photo } from "./photo";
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

/** Header, footer and colours around every page of one salon's own website. */
export function SalonSiteFrame({ slug, children }: { slug: string; children: ReactNode }) {
  const { salon, bookable } = useVisibleSalon(slug);
  const theme = useDb().salons.find((s) => s.id === slug)?.theme ?? "rose";
  if (!salon) return <main className="flex-1">{children}</main>;
  const home = `/s/${salon.id}`;
  const links = [
    ["Services", "services"],
    salon.staff.length && ["Team", "team"],
    salon.gallery.length && ["Gallery", "gallery"],
    ["Visit us", "visit"],
  ].filter((l): l is string[] => !!l);

  return (
    <div style={themeStyle(theme)} className="flex flex-1 flex-col bg-ivory">
      <header className="sticky top-0 z-30 border-b border-line bg-ivory/95 backdrop-blur-md">
        <div className="wrap flex h-18 items-center justify-between gap-5">
          <Link href={home} className="min-w-0 truncate font-display text-xl sm:text-2xl">
            {salon.name}
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-7 md:flex">
            {links.map(([label, id]) => (
              <Link key={id} href={`${home}#${id}`} className="text-sm text-muted transition-colors hover:text-ink">
                {label}
              </Link>
            ))}
          </nav>
          {bookable && (
            <ButtonLink href={`${home}/book`} size="sm">
              Book now
            </ButtonLink>
          )}
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line bg-sand">
        <div className="wrap flex flex-wrap items-center justify-between gap-4 py-8 pr-40 text-sm text-muted">
          <p>
            {salon.name}, {salon.address}
          </p>
          <p>
            Bookings by{" "}
            <Link href="/" className="font-medium text-ink underline-offset-4 hover:underline">
              SalonConnect
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}

const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section id={id} className="wrap max-w-5xl py-14 lg:py-20">
    <h2 className="mb-8 font-display text-3xl sm:text-4xl">{title}</h2>
    {children}
  </section>
);

export function SalonHero({ salon, action, small }: { salon: Salon; action?: ReactNode; small?: boolean }) {
  return (
    <div className={`relative flex items-end overflow-hidden bg-ink ${small ? "min-h-64" : "min-h-[72dvh]"}`}>
      <Photo src={salon.cover} alt="" sizes={small ? "480px" : "100vw"} preload={!small} />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/5" />
      <div className={`relative w-full text-white ${small ? "p-6" : "wrap max-w-5xl py-14 lg:py-20"}`}>
        <p className={`flex items-center gap-1.5 text-white/85 ${small ? "text-xs" : "text-sm"}`}>
          <MapPin className="size-4" /> {salon.area || "Area"}, {salon.city}
        </p>
        {small ? (
          <p className="mt-1.5 break-words font-display text-3xl">{salon.name || "Salon name"}</p>
        ) : (
          <h1 className="mt-3 font-display text-5xl sm:text-7xl">{salon.name}</h1>
        )}
        <p className={small ? "mt-1.5 text-sm text-white/90" : "mt-4 max-w-xl text-lg text-white/90 sm:text-xl"}>
          {salon.tagline || "Your tagline appears here"}
        </p>
        {action}
      </div>
    </div>
  );
}

export function SalonSite({ slug }: { slug: string }) {
  const { ready, salon, preview, bookable } = useVisibleSalon(slug);
  if (!salon) return ready ? <SalonUnavailable standalone /> : <PageSkeleton />;
  const bookHref = `/s/${salon.id}/book`;
  return (
    <>
      {preview && (
        <div className="wrap py-3">
          <PreviewNote />
        </div>
      )}
      <SalonHero
        salon={salon}
        action={
          bookable && (
            <ButtonLink href={bookHref} size="lg" className="mt-8">
              Book Appointment
            </ButtonLink>
          )
        }
      />
      <div className="bg-blush">
        <div className="wrap max-w-5xl py-14 lg:py-20">
          <p className="max-w-3xl font-display text-2xl leading-relaxed sm:text-3xl sm:leading-relaxed">
            {salon.description}
          </p>
          {salon.rating > 0 && (
            <div className="mt-6">
              <Rating value={salon.rating} count={salon.reviewCount} />
            </div>
          )}
        </div>
      </div>
      <Section id="services" title="Services and prices">
        <ServiceMenu salon={salon} bookHref={bookable ? bookHref : undefined} />
      </Section>
      {salon.staff.length > 0 && (
        <div className="bg-sand">
          <Section id="team" title="Meet the team">
            <TeamList salon={salon} />
          </Section>
        </div>
      )}
      {salon.gallery.length > 0 && (
        <Section id="gallery" title="Gallery">
          <Gallery salon={salon} />
        </Section>
      )}
      {salon.reviews.length > 0 && (
        <Section id="reviews" title="What clients say">
          <ReviewList salon={salon} />
        </Section>
      )}
      <div className="bg-blush">
        <Section id="visit" title="Visit us">
          <div className="grid gap-10 md:grid-cols-2 md:gap-16">
            <div>
              <h3 className="mb-3 font-display text-xl">Opening hours</h3>
              <HoursList salon={salon} />
            </div>
            <div>
              <h3 className="mb-3 font-display text-xl">Contact</h3>
              <ContactList salon={salon} />
              {bookable && (
                <ButtonLink href={bookHref} size="lg" className="mt-8">
                  Book Appointment
                </ButtonLink>
              )}
            </div>
          </div>
        </Section>
      </div>
    </>
  );
}
