import Link from "next/link";
import { ArrowRight, CalendarCheck, Clock, ReceiptText, Scissors, Search, ShieldCheck } from "lucide-react";
import { FeaturedSalons, PopularSalons } from "@/components/home-salons";
import { Photo } from "@/components/photo";
import { SearchBar } from "@/components/search-bar";
import { Avatar, ButtonLink } from "@/components/ui";
import { CATEGORIES } from "@/data/categories";
import { IMG } from "@/data/images";

const STEPS = [
  { icon: Search, title: "Discover your preferred salon", text: "Filter by city and service, then compare prices, ratings and photos." },
  { icon: Scissors, title: "Select a service and time", text: "Pick a treatment, choose your stylist and see the slots that are really open." },
  { icon: CalendarCheck, title: "Book or ask", text: "Haircuts are booked at once. For colour, bridal and other services, send an inquiry and chat with the stylist first." },
];

const REASONS = [
  { icon: ReceiptText, title: "Prices before you go", text: "Every service lists its price and duration in LKR. The only extra is a flat LKR 50 booking fee." },
  { icon: Clock, title: "Book at any hour", text: "No calling during opening hours or waiting on a reply to a message." },
  { icon: ShieldCheck, title: "Every salon is verified", text: "Our team checks the business, its owner and its premises before setting up a salon." },
];

const TESTIMONIALS = [
  {
    quote: "I used to message three salons on a Friday and hope. Now I see who has a slot after work and book it on the bus home.",
    name: "Tharushi Amarasinghe",
    place: "Colombo",
  },
  {
    quote: "Comparing bridal prices in Kandy saved us weeks of phone calls. The trial session was booked the same evening.",
    name: "Hiruni Alwis",
    place: "Kandy",
  },
  {
    quote: "My barber is always busy on Saturdays. Now my chair is waiting when I walk in.",
    name: "Roshan Fernando",
    place: "Negombo",
  },
];

export default function HomePage() {
  return (
    <>
      <section className="wrap pt-5 sm:pt-6">
        <div className="relative overflow-hidden rounded-4xl bg-[#e3b9bd]">
          <div className="relative h-72 sm:h-96 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[62%]">
            <Photo
              src={IMG.longHair}
              alt="A woman with long, softly waved brown hair seen from behind"
              sizes="(max-width: 1024px) 100vw, 780px"
              preload
              className="object-[50%_30%]"
            />
            <div className="absolute -inset-px bg-gradient-to-t from-[#e3b9bd] to-transparent to-40% lg:bg-gradient-to-r lg:to-45%" />
          </div>
          <div className="relative -mt-10 px-6 pb-24 sm:px-10 lg:mt-0 lg:max-w-2xl lg:px-16 lg:pb-40 lg:pt-28">
            <h1 className="font-display text-[2.6rem] leading-[1.08] sm:text-6xl lg:text-7xl">
              Your perfect salon, just a booking away.
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink/85">
              Discover salons across Sri Lanka, compare services and prices, and reserve a time that suits you.
            </p>
          </div>
        </div>
        <div className="relative z-10 mx-auto -mt-14 max-w-4xl px-3 lg:-mt-20">
          <SearchBar />
        </div>
      </section>

      <section id="categories" className="wrap py-20 lg:py-28">
        <h2 className="font-display text-4xl sm:text-5xl">What are you in the mood for?</h2>
        <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {CATEGORIES.map((c) => (
            <Link
              key={c.id}
              href={`/salons?category=${c.id}`}
              className="group relative aspect-[4/5] overflow-hidden rounded-3xl bg-sand"
            >
              <Photo
                src={c.image}
                alt=""
                sizes="(max-width: 1024px) 50vw, 300px"
                className="transition-transform duration-700 group-hover:scale-105"
              />
              <span className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent" />
              <span className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-5">
                <span className="block font-display text-lg leading-tight sm:text-2xl">{c.name}</span>
                <span className="mt-1 hidden text-sm text-white/80 sm:block">{c.blurb}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-sand py-20 lg:py-28">
        <div className="wrap">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-4xl sm:text-5xl">Featured salons</h2>
            <Link href="/salons" className="inline-flex items-center gap-2 text-sm font-medium text-rose hover:text-ink">
              See all salons <ArrowRight className="size-4" />
            </Link>
          </div>
          <FeaturedSalons />
        </div>
      </section>

      <section id="how-it-works" className="wrap py-20 lg:py-28">
        <h2 className="font-display text-4xl sm:text-5xl">Booked in three steps</h2>
        <ol className="mt-12 grid gap-10 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="border-t border-ink pt-6">
              <div className="flex items-center justify-between">
                <span className="font-display text-5xl text-rose">{i + 1}</span>
                <Icon className="size-6 text-muted" />
              </div>
              <h3 className="mt-6 font-display text-2xl">{title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap pb-20 lg:pb-28">
        <h2 className="mb-10 font-display text-4xl sm:text-5xl">Popular this month</h2>
        <PopularSalons />
      </section>

      <section className="bg-blush py-20 lg:py-28">
        <div className="wrap grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <div className="relative aspect-[4/3] overflow-hidden rounded-4xl lg:aspect-[4/5]">
            <Photo
              src={IMG.basinSmile}
              alt="A stylist smiling while washing a client's hair"
              sizes="(max-width: 1024px) 100vw, 580px"
            />
          </div>
          <div>
            <h2 className="font-display text-4xl sm:text-5xl">Why choose SalonConnect?</h2>
            <dl className="mt-10 space-y-8">
              {REASONS.map(({ icon: Icon, title, text }) => (
                <div key={title} className="flex gap-5">
                  <Icon className="mt-1 size-6 shrink-0 text-rose" />
                  <div>
                    <dt className="font-display text-2xl">{title}</dt>
                    <dd className="mt-1.5 max-w-md leading-relaxed text-ink/75">{text}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="wrap py-20 lg:py-28">
        <h2 className="font-display text-4xl sm:text-5xl">From our customers</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure key={t.name} className="card flex flex-col p-7 shadow-card">
              <blockquote className="flex-1 text-lg leading-relaxed">“{t.quote}”</blockquote>
              <figcaption className="mt-7 flex items-center gap-3">
                <Avatar name={t.name} />
                <span className="text-sm">
                  <span className="block font-medium">{t.name}</span>
                  <span className="text-muted">{t.place}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="wrap pb-20 lg:pb-28">
        <div className="relative overflow-hidden rounded-4xl bg-ink">
          <Photo src={IMG.blushSalon} alt="" sizes="(max-width: 1248px) 100vw, 1200px" className="opacity-35" />
          <div className="relative flex flex-col items-start gap-8 px-7 py-16 text-white sm:px-14 lg:flex-row lg:items-center lg:justify-between lg:py-20">
            <div className="max-w-xl">
              <h2 className="font-display text-4xl sm:text-5xl">Your next appointment is waiting.</h2>
              <p className="mt-4 text-lg text-white/85">
                Run a salon? We&apos;ll build your website for free, and you keep the full price of every service.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/salons" variant="soft" size="lg">
                Find a Salon
              </ButtonLink>
              <ButtonLink
                href="/for-salons"
                variant="ghost"
                size="lg"
                className="border border-white/50 text-white"
              >
                Join as a salon
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
