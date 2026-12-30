import type { Metadata } from "next";
import { Photo } from "@/components/photo";
import { ButtonLink } from "@/components/ui";
import { IMG } from "@/data/images";

export const metadata: Metadata = { title: "About" };

const FACTS = [
  { title: "For customers", text: "Browse and compare for free. Each appointment adds one flat LKR 50 booking fee, shown before you pay." },
  { title: "For salons", text: "We verify your business and build your website for you. You set your own prices and hours, and receive the full service price." },
  { title: "On your terms", text: "Haircuts are booked at once. For everything else you talk to the customer first, set the price, and they pay to confirm." },
];

export default function AboutPage() {
  return (
    <div className="wrap py-14 lg:py-20">
      <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <div>
          <h1 className="font-display text-4xl leading-tight sm:text-6xl">Good salons deserve to be easy to find.</h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">
            In Sri Lanka, booking a salon often means phone calls, unanswered messages and guessing at prices.
            SalonConnect puts salons, prices and open times in one place, so customers can choose with confidence and
            salons can fill their chairs.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/salons" size="lg">
              Find a Salon
            </ButtonLink>
            <ButtonLink href="/for-salons" size="lg" variant="secondary">
              Join as a salon
            </ButtonLink>
          </div>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-4xl bg-sand">
          <Photo
            src={IMG.blowDry}
            alt="A stylist blow-drying a client's hair in a bright salon"
            sizes="(max-width: 1024px) 100vw, 580px"
            preload
          />
        </div>
      </div>
      <dl className="mt-20 grid gap-10 md:grid-cols-3">
        {FACTS.map((f) => (
          <div key={f.title} className="border-t border-ink pt-6">
            <dt className="font-display text-2xl">{f.title}</dt>
            <dd className="mt-2 leading-relaxed text-muted">{f.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
