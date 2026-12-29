import { OwnerShell } from "@/components/owner/owner-shell";
import { requireRole } from "@/lib/auth";

export default async function Layout({ children }: LayoutProps<"/owner">) {
  return <OwnerShell viewer={await requireRole("owner")}>{children}</OwnerShell>;
}
