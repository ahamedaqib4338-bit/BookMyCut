"use client";

import { PageTitle } from "../dashboard-shell";
import { InquiryChat, InquiryList } from "../inquiry-chat";
import { useOwnerSalon } from "./owner-shell";

export function OwnerMessages() {
  const { inquiries, base } = useOwnerSalon();
  return (
    <>
      <PageTitle title="Messages">Customers who sent an inquiry.</PageTitle>
      <InquiryList items={inquiries} side="salon" href={(id) => `${base}/messages/${id}`} />
    </>
  );
}

export function OwnerChat({ id }: { id: string }) {
  const { inquiries, base } = useOwnerSalon();
  const inquiry = inquiries.find((q) => q.id === id);
  return inquiry ? <InquiryChat inquiry={inquiry} side="salon" back={`${base}/messages`} /> : <OwnerMessages />;
}
