import type { Gender, Role } from "./types";

/** The signed-in person, as the server knows them. */
export interface Viewer {
  id: string;
  email: string;
  name: string;
  phone: string;
  city: string;
  gender?: Gender;
  joinedOn: string;
  suspended: boolean;
  /** Inquiries with a new reply, for a customer */
  unread: number;
  role: Role;
  /** An administrator who has given a password but not yet the authenticator code. */
  needsCode: boolean;
  salons: { slug: string; name: string }[];
}

export const HOME: Record<Role, string> = { customer: "/account", owner: "/owner", admin: "/admin" };

/** Where to go after logging in. Only pages on this site are allowed, and never the login pages themselves. */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/")) return null;
  const base = "http://internal.invalid";
  const url = URL.canParse(value, base) ? new URL(value, base) : null;
  if (!url || url.origin !== base || /^\/(login|signup|auth)(\/|$)/.test(url.pathname)) return null;
  return url.pathname + url.search;
}

export const withNext = (path: string, next: string | null | undefined) =>
  next ? `${path}?next=${encodeURIComponent(next)}` : path;
