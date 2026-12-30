"use client";

import type { Message } from "@/lib/types";
import { PageTitle } from "../dashboard-shell";
import { InquiryChat, InquiryList } from "../inquiry-chat";
import { useOwnerSalon } from "./owner-shell";

export function OwnerMessages() {
  const { inquiries, bookings, base } = useOwnerSalon();
  return (
    <>
      <PageTitle title="Messages">Customers who sent an inquiry.</PageTitle>
      <InquiryList items={inquiries} bookings={bookings} side="salon" href={(id) => `${base}/messages/${id}`} />
    </>
  );
}

/** `messages` is the whole conversation. The practice page already has it. */
export function OwnerChat({ id, messages }: { id: string; messages?: Message[] }) {
  const { inquiries, bookings, base, chat } = useOwnerSalon();
  const inquiry = inquiries.find((q) => q.id === id);
  if (!inquiry) return <OwnerMessages />;
  return (
    <InquiryChat
      inquiry={{ ...inquiry, messages: messages ?? inquiry.messages }}
      bookings={bookings}
      act={chat}
      side="salon"
      back={`${base}/messages`}
    />
  );
}
