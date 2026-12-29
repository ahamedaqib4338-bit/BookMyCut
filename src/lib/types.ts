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

export type BookingMode = "auto" | "manual";
export type SalonStatus = "pending" | "approved" | "rejected" | "suspended";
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

export interface Salon {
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
  bookingMode: BookingMode;
  status: SalonStatus;
  registeredOn: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  joinedOn: string;
  status: "active" | "suspended";
}

export interface Booking {
  id: string;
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
  | { role: "customer"; customerId: string }
  | { role: "owner"; salonId: string }
  | { role: "admin" }
  | null;

export type Role = "customer" | "owner" | "admin";

export interface Database {
  version: number;
  salons: Salon[];
  customers: Customer[];
  bookings: Booking[];
  session: Session;
}
