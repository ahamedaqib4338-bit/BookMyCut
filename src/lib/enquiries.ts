import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Enquiry } from "./types";

const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Colombo" }); // YYYY-MM-DD

/** Salons asking to join, newest first. Only administrators get any back. */
export const getEnquiries = cache(async (): Promise<Enquiry[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("enquiries").select().order("created_at", { ascending: false });
  if (error) throw new Error(`Could not load the enquiries: ${error.message}`);
  return data.map(({ salon_name, contact_name, created_at, ...e }) => ({
    ...e,
    salonName: salon_name,
    contactName: contact_name,
    createdOn: day.format(new Date(created_at)),
  }));
});
