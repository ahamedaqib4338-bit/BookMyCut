// Domain model. These shapes are intended to map 1:1 onto future API responses.

export type CategoryId =
  | "hair"
  | "colour"
  | "beauty"
  | "skin"
  | "nails"
  | "bridal"
  | "mens"
  | "spa";

/** Only administrators create salons. A draft is hidden until its checks pass and it is published. */
export type SalonStatus = "draft" | "approved" | "suspended";
export type ThemeId = "rose" | "sage" | "ocean" | "plum" | "terracotta" | "bronze" | "midnight";
export type BookingStatus = "pending" | "confirmed" | "completed" | "cancelled" | "rejected";

export interface Service {
  id: string;
  name: string;
  description: string;
  category: CategoryId;
  /** LKR */
  price: number;
  /** Minutes */
  duration: number;
  /** Set only when the salon overrides the usual rule. Read it through `isInstant` in lib/availability. */
  instant?: boolean;
}

export interface Staff {
  id: string;
  name: string;
  title: string;
  serviceIds: string[];
  /** Working weekdays, 0 = Sunday */
  days: number[];
  start: string;
  end: string;
}

export interface DayHours {
  open: string;
  close: string;
  closed: boolean;
}

export interface Review {
  author: string;
  rating: number;
  text: string;
  service: string;
}

/** What an administrator confirms before a salon can go live. */
export interface SalonChecks {
  registration: boolean;
  owner: boolean;
  premises: boolean;
}

/** A salon asking to join. An administrator turns it into a website or declines it. */
export interface Enquiry {
  id: string;
  salonName: string;
  contactName: string;
  phone: string;
  email: string;
  city: string;
  message: string;
  createdOn: string;
  status: "new" | "accepted" | "declined";
}

export interface Salon {
  /** Also the web address: /s/{id}. Fixed once created so shared links keep working. */
  id: string;
  name: string;
  tagline: string;
  description: string;
  city: string;
  area: string;
  address: string;
  phone: string;
  email: string;
  ownerName: string;
  cover: string;
  gallery: string[];
  rating: number;
  reviewCount: number;
  reviews: Review[];
  featured: boolean;
  /** Index 0 = Sunday */
  hours: DayHours[];
  services: Service[];
  staff: Staff[];
  /**
   * How far ahead online booking starts, counted in half-hour slots from the one running now.
   * 2 at 10:10 means 11:00: the barber keeps 10:30 for people who walk in.
   */
  leadSlots: number;
  theme: ThemeId;
  registrationNo: string;
  checks: SalonChecks;
  status: SalonStatus;
  registeredOn: string;
}

/** A salon as administrators manage it. Here `email` is the owner's private login; the website shows `publicEmail`. */
export interface AdminSalon extends Salon {
  /** The database's permanent id. Empty until first saved. */
  dbId: string;
  publicEmail: string;
}

/** What anyone may see of a salon. The owner's name and the verification details stay with administrators. */
export type PublicSalon = Omit<Salon, "ownerName" | "registrationNo" | "checks" | "registeredOn">;

/** A salon as its owner manages it. */
export interface OwnerSalon extends PublicSalon {
  /** The database's permanent id. */
  dbId: string;
}

/** Enough of a salon for cards, search and filters. */
export type SalonListing = Pick<
  Salon,
  "id" | "name" | "city" | "area" | "cover" | "rating" | "reviewCount" | "featured" | "status"
> & { services: Pick<Service, "id" | "name" | "category" | "price" | "instant">[] };

export type Gender = "female" | "male" | "private";

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  joinedOn: string;
  status: "active" | "suspended";
  /** Asked with the first inquiry, then remembered. */
  gender?: Gender;
}

/** Time the salon filled in itself: a phone booking, a walk-in, or closed for a while. */
export interface Block {
  id: string;
  salonId: string;
  staffId: string;
  date: string;
  time: string;
  duration: number;
  kind: "phone" | "walkin" | "closed";
  name: string;
  /** Shared by the blocks made when the whole shop closes, so they reopen together. */
  group?: string;
}

export interface Message {
  /** "note" is written by the app, e.g. when an offer is made or paid. */
  from: "customer" | "salon" | "note";
  text: string;
  at: string;
}

/**
 * A customer asking for anything other than a haircut. Accepting it creates a pending booking,
 * which holds the time until the customer pays.
 */
export interface Inquiry {
  id: string;
  salonId: string;
  customerId: string;
  serviceId: string;
  staffId: string;
  salonName: string;
  customerName: string;
  gender: Gender;
  phone: string;
  /** Missing if the salon is no longer live. */
  salonPhone?: string;
  serviceName: string;
  staffName: string;
  price: number;
  duration: number;
  date: string;
  time: string;
  /** Oldest first. Lists only load the latest one. */
  messages: Message[];
  declined: boolean;
  /** The latest offer. Its booking is missing if it ran out before it was paid. */
  bookingId?: string;
  unreadBySalon: boolean;
  unreadByCustomer: boolean;
  createdAt: string;
}

export interface Booking {
  id: string;
  /** The number people see. Missing in the sample data, where it is the id. */
  reference?: string;
  /** The customer's number, for the salon */
  phone?: string;
  salonId: string;
  customerId: string;
  serviceId: string;
  staffId: string;
  /** Names, price and duration are copied at booking time so later edits don't rewrite history. */
  salonName: string;
  customerName: string;
  serviceName: string;
  staffName: string;
  duration: number;
  price: number;
  fee: number;
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm */
  time: string;
  status: BookingStatus;
  type: "instant" | "request";
  createdAt: string;
}

export type Session =
  | { role: "customer"; customerId: string; unread: number }
  | { role: "owner"; salonId: string; salonName: string }
  | { role: "admin" }
  | null;

export type Role = "customer" | "owner" | "admin";

export interface Database {
  version: number;
  salons: Salon[];
  customers: Customer[];
  bookings: Booking[];
  blocks: Block[];
  inquiries: Inquiry[];
  session: Session;
}
