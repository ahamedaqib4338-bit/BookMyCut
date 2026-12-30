import type { Metadata } from "next";
import { DayCalendar } from "@/components/owner/day-calendar";

export const metadata: Metadata = { title: "Calendar" };

export default function Page() {
  return <DayCalendar />;
}
