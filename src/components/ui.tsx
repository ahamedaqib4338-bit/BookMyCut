"use client";

import Link from "next/link";
import { Star, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import type { BookingStatus, SalonStatus } from "@/lib/types";
import { initials } from "@/lib/format";

/* ---------- Buttons ---------- */

const VARIANTS = {
  primary: "bg-primary text-white hover:bg-primary-hover",
  secondary: "border border-line bg-white text-ink hover:border-ink",
  soft: "bg-blush text-rose hover:bg-petal",
  ghost: "text-muted hover:bg-sand hover:text-ink",
  danger: "border border-line bg-white text-red-700 hover:border-red-700 hover:bg-red-50",
};
const SIZES = { sm: "h-9 px-4 text-sm", md: "h-11 px-5 text-sm", lg: "h-13 px-7 text-base" };
type Look = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES };

const look = ({ variant = "primary", size = "md" }: Look, extra = "") =>
  `inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-colors duration-200 disabled:pointer-events-none disabled:opacity-40 ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;

export const Button = ({ variant, size, className, type = "button", ...props }: ComponentProps<"button"> & Look) => (
  <button type={type} className={look({ variant, size }, className)} {...props} />
);
export const ButtonLink = ({ variant, size, className, ...props }: ComponentProps<typeof Link> & Look) => (
  <Link className={look({ variant, size }, className)} {...props} />
);

/* ---------- Forms ---------- */

export const inputClass =
  "w-full min-h-11 rounded-xl border border-line bg-white px-3.5 py-2.5 text-base sm:text-sm text-ink placeholder:text-muted/70 transition-colors hover:border-muted/60 focus:border-rose focus:outline-none focus:ring-2 focus:ring-petal";

export type Errors = Record<string, string | undefined>;

export function Field({
  label,
  error,
  hint,
  className = "",
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="mt-1.5 block text-sm text-red-700">
          {error}
        </span>
      ) : (
        hint && <span className="mt-1.5 block text-sm text-muted">{hint}</span>
      )}
    </label>
  );
}

export const FormError = ({ children }: { children?: ReactNode }) =>
  children ? (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
      {children}
    </p>
  ) : null;

/** A selectable pill backed by a real checkbox. */
export const CheckPill = ({ children, ...props }: ComponentProps<"input">) => (
  <label className="cursor-pointer">
    <input type="checkbox" className="peer sr-only" {...props} />
    <span className="inline-flex min-h-9 items-center rounded-full border border-line px-3.5 text-sm transition-colors hover:border-muted peer-checked:border-rose peer-checked:bg-blush peer-checked:text-rose peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-rose">
      {children}
    </span>
  </label>
);

/* ---------- Overlays ---------- */

/** Mount to open, unmount to close. */
export function Modal({
  title,
  onClose,
  wide,
  children,
}: {
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      className={`animate-rise m-auto max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-3xl bg-white p-0 text-ink shadow-lift ${wide ? "max-w-3xl" : "max-w-lg"}`}
    >
      <div className="p-6 sm:p-8">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="font-display text-2xl">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 -mt-1 rounded-full p-2 text-muted hover:bg-sand hover:text-ink"
          >
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function ConfirmDialog({
  title,
  children,
  action,
  keep = "Keep it",
  onConfirm,
  onClose,
}: {
  title: string;
  children: ReactNode;
  action: string;
  keep?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="text-muted">{children}</div>
      <div className="mt-7 flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          {keep}
        </Button>
        <Button
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {action}
        </Button>
      </div>
    </Modal>
  );
}

/* ---------- Display ---------- */

const STATUS: Record<BookingStatus | SalonStatus, [label: string, className: string]> = {
  pending: ["Waiting for payment", "bg-amber-50 text-amber-800 ring-amber-200"],
  confirmed: ["Confirmed", "bg-emerald-50 text-emerald-800 ring-emerald-200"],
  completed: ["Completed", "bg-sky-50 text-sky-800 ring-sky-200"],
  cancelled: ["Cancelled", "bg-stone-100 text-stone-600 ring-stone-200"],
  rejected: ["Declined", "bg-red-50 text-red-800 ring-red-200"],
  draft: ["Draft", "bg-amber-50 text-amber-800 ring-amber-200"],
  approved: ["Live", "bg-emerald-50 text-emerald-800 ring-emerald-200"],
  suspended: ["Suspended", "bg-stone-100 text-stone-600 ring-stone-200"],
};

export function StatusBadge({ status }: { status: BookingStatus | SalonStatus }) {
  const [label, className] = STATUS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${className}`}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

export const Rating = ({ value, count }: { value: number; count?: number }) =>
  value ? (
    <span className="inline-flex items-center gap-1 text-sm">
      <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden />
      <span className="font-semibold">{value.toFixed(1)}</span>
      {count !== undefined && <span className="text-muted">({count})</span>}
    </span>
  ) : (
    <span className="rounded-full bg-blush px-2.5 py-1 text-xs font-medium text-rose">New</span>
  );

export const Avatar = ({ name, className = "size-11 text-sm" }: { name: string; className?: string }) => (
  <span
    aria-hidden
    className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blush to-petal font-semibold text-rose ${className}`}
  >
    {initials(name)}
  </span>
);

export const Skeleton = ({ className = "" }: { className?: string }) => (
  <div className={`animate-pulse rounded-2xl bg-sand ${className}`} />
);

export const PageSkeleton = () => (
  <div className="wrap space-y-5 py-12" role="status" aria-label="Loading">
    <Skeleton className="h-10 w-64" />
    <Skeleton className="h-40" />
    <Skeleton className="h-64" />
  </div>
);

export const EmptyState = ({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) => (
  <div className="flex flex-col items-center rounded-3xl border border-dashed border-line bg-white/60 px-6 py-14 text-center">
    <span className="mb-4 rounded-full bg-blush p-4 text-rose">
      <Icon className="size-6" />
    </span>
    <h3 className="font-display text-xl">{title}</h3>
    {children && <p className="mt-2 max-w-sm text-sm text-muted">{children}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export function Tabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
}) {
  return (
    <div className="flex gap-1.5 overflow-x-auto p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-9 whitespace-nowrap rounded-full px-4 text-sm transition-colors ${value === o.value ? "bg-ink text-white" : "text-muted hover:bg-sand hover:text-ink"}`}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 tabular-nums opacity-70">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}
