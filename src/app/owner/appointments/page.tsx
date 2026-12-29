import type { Metadata } from "next";
import { OwnerAppointments } from "@/components/owner/appointments";

export const metadata: Metadata = { title: "Appointments" };

export default function Page() {
  return <OwnerAppointments />;
}
