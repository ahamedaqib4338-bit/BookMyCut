import {
  acceptInquiry,
  declineInquiry,
  markRead,
  sendMessage,
  withdrawOffer,
  type Offer,
  type Result,
} from "@/lib/actions";
import { getDb } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";
import { sender } from "./owner/calendar-actions";

/** What people can do in a chat. The practice page does it in the browser, everyone else in the database. */
export interface ChatActions {
  send(id: string, text: string): Promise<Result>;
  read(id: string): Promise<Result>;
  accept(id: string, offer: Offer): Promise<Result>;
  withdraw(id: string): Promise<Result>;
  decline(id: string): Promise<Result>;
  /** Pays the offer on screen, by its booking. */
  pay(bookingId: string): Promise<Result>;
  /** Reloads the page if the chat no longer has this many messages. */
  check(id: string, count: number): Promise<void>;
}

const done: Result = { ok: true, value: undefined };

/** The practice page only has the salon's side. */
export const practiceChat = (salonId: string): ChatActions => ({
  send: async (id, text) => (sendMessage(id, text), done),
  read: async (id) => (markRead(id), done),
  accept: async (id, offer) => acceptInquiry(getDb().salons.find((s) => s.id === salonId)!, id, offer),
  withdraw: async (id) => withdrawOffer(id),
  decline: async (id) => (declineInquiry(id), done),
  pay: async () => done,
  check: async () => {},
});

export function liveChat(refresh: () => void): ChatActions {
  const supabase = createClient();
  const send = sender(refresh);
  const nothing = () => undefined;
  return {
    send: (id, text) => send(supabase.rpc("send_message", { p_inquiry: id, p_text: text }), nothing),
    read: (id) => send(supabase.rpc("mark_read", { p_inquiry: id }), nothing),
    accept: (id, { date, time, duration, price }) =>
      send(
        supabase.rpc("accept_inquiry", {
          p_inquiry: id,
          p_date: date,
          p_time: time,
          p_duration: duration,
          p_price: price,
        }),
        nothing,
      ),
    withdraw: (id) => send(supabase.rpc("withdraw_offer", { p_inquiry: id }), nothing),
    decline: (id) => send(supabase.rpc("decline_inquiry", { p_inquiry: id }), nothing),
    pay: (bookingId) => send(supabase.rpc("pay_offer", { p_booking: bookingId }), nothing),
    // Every step in a chat adds a message, so counting them is enough.
    check: async (id, count) => {
      const latest = await supabase.from("messages").select("id", { count: "exact", head: true }).eq("inquiry_id", id);
      if (latest.count !== null && latest.count !== count) refresh();
    },
  };
}
