import type { Metadata } from "next";
import { OwnerAppointments } from "@/components/owner/appointments";

export const metadata: Metadata = { title: "All bookings" };

export default function Page() {
  return <OwnerAppointments />;
}
