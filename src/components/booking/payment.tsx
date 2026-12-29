"use client";

import { Building2, CreditCard, LoaderCircle, Smartphone } from "lucide-react";
import { useState } from "react";
import { lkr, PLATFORM_FEE } from "@/lib/format";
import { Button } from "../ui";

const METHODS = [
  { id: "card", label: "Demo card", detail: "Ending 4242", icon: CreditCard },
  { id: "wallet", label: "Demo mobile wallet", detail: "077 555 0101", icon: Smartphone },
  { id: "bank", label: "Demo bank transfer", detail: "Instant transfer", icon: Building2 },
];

/** Simulated checkout. It deliberately has no fields for real payment details. */
export function Payment({
  price,
  busy,
  request,
  onPay,
}: {
  price: number;
  busy: boolean;
  request: boolean;
  onPay: () => void;
}) {
  const [method, setMethod] = useState("card");
  return (
    <div>
      <p className="mb-5 rounded-2xl bg-amber-50 px-5 py-3.5 text-sm text-amber-900">
        This is a simulated payment. No money moves and no card details are needed.
      </p>
      <fieldset disabled={busy} className="space-y-3">
        <legend className="mb-3 text-sm font-medium">Payment method</legend>
        {METHODS.map(({ id, label, detail, icon: Icon }) => (
          <label
            key={id}
            className="flex cursor-pointer items-center gap-4 rounded-2xl border border-line bg-white p-4 transition-colors hover:border-muted has-checked:border-rose has-checked:bg-blush/50 has-focus-visible:outline-2 has-focus-visible:outline-rose"
          >
            <input
              type="radio"
              name="method"
              checked={method === id}
              onChange={() => setMethod(id)}
              className="size-4 accent-rose"
            />
            <Icon className="size-5 text-muted" />
            <span className="flex-1 font-medium">{label}</span>
            <span className="text-sm text-muted">{detail}</span>
          </label>
        ))}
      </fieldset>
      <dl className="card mt-6 space-y-3 p-6 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">To the salon</dt>
          <dd className="tabular-nums">{lkr(price)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">SalonConnect booking fee</dt>
          <dd className="tabular-nums">{lkr(PLATFORM_FEE)}</dd>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-lg font-semibold">
          <dt>Total</dt>
          <dd className="tabular-nums">{lkr(price + PLATFORM_FEE)}</dd>
        </div>
      </dl>
      <Button size="lg" className="mt-6 w-full" disabled={busy} onClick={onPay}>
        {busy ? (
          <>
            <LoaderCircle className="size-5 animate-spin" /> Processing payment
          </>
        ) : (
          `Pay ${lkr(price + PLATFORM_FEE)}${request ? " and send request" : ""}`
        )}
      </Button>
      {request && (
        <p className="mt-3 text-center text-sm text-muted">
          Your payment is only authorised now. It completes when the salon accepts.
        </p>
      )}
    </div>
  );
}
