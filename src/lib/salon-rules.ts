import type { AdminSalon, DayHours, SalonChecks } from "./types";
import { DAY_NAMES, isEmail, isPhone, toMinutes } from "./format";

export const CHECKS: { key: keyof SalonChecks; label: string; detail: string }[] = [
  { key: "registration", label: "Business registration checked", detail: "The certificate matches the salon name and address." },
  { key: "owner", label: "Owner's identity confirmed", detail: "You've seen their NIC. Don't record the number here." },
  { key: "premises", label: "Premises confirmed", detail: "By a visit or a live video call from the salon." },
];

export interface Problem {
  /** Builder step, see STEPS in the salon builder */
  step: number;
  field: string;
  text: string;
}

export const slugify = (v: string) =>
  v
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

const digits = (v: string) => v.replace(/\D/g, "").replace(/^94/, "0");
const same = (a: string, b: string) => !!a.trim() && a.trim().toLowerCase() === b.trim().toLowerCase();

/** Enough of the other salons to spot a clash. */
export type SalonKey = Pick<AdminSalon, "dbId" | "id" | "name" | "phone" | "registrationNo">;
export const salonKey = ({ dbId, id, name, phone, registrationNo }: AdminSalon): SalonKey => ({
  dbId,
  id,
  name,
  phone,
  registrationNo,
});

/** Everything that stops a salon going live. An empty list means it can be published. */
export function salonProblems(s: AdminSalon, all: SalonKey[]): Problem[] {
  const out: Problem[] = [];
  const others = all.filter((o) => o.dbId !== s.dbId);
  const need = (ok: boolean, step: number, field: string, text: string) => {
    if (!ok) out.push({ step, field, text });
  };

  need(s.name.trim().length >= 2, 0, "name", "Enter the salon's name");
  need(s.ownerName.trim().length >= 2, 0, "ownerName", "Enter the owner's name");
  need(isEmail(s.email), 0, "email", "Enter a valid email address");
  need(!s.publicEmail.trim() || isEmail(s.publicEmail), 0, "publicEmail", "Enter a valid email address, or leave it empty");
  need(isPhone(s.phone), 0, "phone", "Use a number like 011 234 5678");
  need(s.area.trim().length >= 2, 0, "area", "Enter a neighbourhood");
  need(s.address.trim().length >= 5, 0, "address", "Enter the street address");
  need(s.registrationNo.trim().length >= 3, 0, "registrationNo", "Enter the business registration number");
  const twinReg = others.find((o) => same(o.registrationNo, s.registrationNo));
  need(!twinReg, 0, "registrationNo", `Already used by ${twinReg?.name}`);
  const twinPhone = isPhone(s.phone) && others.find((o) => digits(o.phone) === digits(s.phone));
  need(!twinPhone, 0, "phone", `Already used by ${twinPhone && twinPhone.name}`);
  for (const c of CHECKS) need(s.checks[c.key], 0, "checks", `Not done: ${c.label}`);

  need(s.id.length >= 3 && s.id === slugify(s.id), 1, "id", "Use at least 3 letters, numbers or hyphens");
  need(!others.some((o) => o.id === s.id), 1, "id", "That web address is already in use");
  need(s.tagline.trim().length >= 5, 1, "tagline", "Add a short tagline");
  need(s.description.trim().length >= 20, 1, "description", "Write at least 20 characters");
  need(!!s.cover, 1, "cover", "Choose a cover image");

  need(s.hours.some((h) => !h.closed), 2, "hours", "Open at least one day a week");
  const bad = s.hours.findIndex((h) => !h.closed && !(h.open && h.close && h.close > h.open));
  need(bad < 0, 2, "hours", `${DAY_NAMES[bad]}: closing time must be after opening time`);

  need(s.services.length > 0, 3, "services", "Add at least one service");
  const longest = Math.max(0, ...s.hours.filter((h) => !h.closed && h.open && h.close).map((h) => toMinutes(h.close) - toMinutes(h.open)));
  s.services.forEach((x) => {
    const label = x.name.trim() || "Unnamed service";
    need(x.name.trim().length >= 2, 3, x.id, "Enter a service name");
    need(Number.isInteger(x.price) && x.price >= 100 && x.price <= 1000000, 3, x.id, `${label}: price must be LKR 100 or more`);
    need(Number.isInteger(x.duration) && x.duration >= 10 && x.duration <= 480, 3, x.id, `${label}: duration must be 10 to 480 minutes`);
    if (bad < 0 && longest) need(x.duration <= longest, 3, x.id, `${label}: longer than the salon's opening hours`);
  });

  need(s.staff.length > 0, 4, "staff", "Add at least one staff member");
  s.staff.forEach((m) => need(m.name.trim().length >= 2 && m.title.trim().length >= 2, 4, m.id, "Enter a name and role"));
  if (s.staff.length)
    s.services.forEach((x) =>
      need(s.staff.some((m) => m.serviceIds.includes(x.id)), 4, "cover-staff", `Nobody is assigned to ${x.name || "a service"}`),
    );
  return out;
}

/** Hours as the database takes them: a closed day still needs times. */
export const hoursRow = (hours: DayHours[]) =>
  hours.map((h) => (h.closed ? { open: h.open || "09:00", close: h.close || "17:00", closed: true } : { ...h }));
