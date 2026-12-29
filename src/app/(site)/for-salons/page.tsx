import type { Metadata } from "next";
import { EnquiryForm } from "@/components/enquiry-form";

export const metadata: Metadata = { title: "For salons" };

const STEPS = [
  { title: "Tell us about your salon", text: "Send the short form. There is nothing to pay." },
  { title: "We verify you", text: "We check your business registration, the owner's identity and your premises." },
  { title: "We build your website", text: "You get your own site with online booking, and a dashboard to run it." },
];

export default function ForSalonsPage() {
  return (
    <div className="wrap grid gap-14 py-14 lg:grid-cols-2 lg:gap-20 lg:py-20">
      <div>
        <h1 className="font-display text-4xl leading-tight sm:text-6xl">Your own salon website, built for you.</h1>
        <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
          Every salon on SalonConnect is checked and set up by our team, so customers know the salon they book is real.
        </p>
        <ol className="mt-10 space-y-7">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-5">
              <span className="font-display text-3xl text-rose">{i + 1}</span>
              <div>
                <h2 className="font-display text-xl">{s.title}</h2>
                <p className="mt-1 max-w-md text-muted">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="card p-6 shadow-card sm:p-8 lg:self-start">
        <EnquiryForm />
      </div>
    </div>
  );
}
