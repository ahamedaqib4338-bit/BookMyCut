import { AdminShell } from "@/components/admin/admin-shell";
import { requireRole } from "@/lib/auth";
import { getEnquiries } from "@/lib/enquiries";

export default async function Layout({ children }: LayoutProps<"/admin">) {
  const viewer = await requireRole("admin");
  const waiting = (await getEnquiries()).filter((e) => e.status === "new").length;
  return (
    <AdminShell viewer={viewer} waiting={waiting}>
      {children}
    </AdminShell>
  );
}
