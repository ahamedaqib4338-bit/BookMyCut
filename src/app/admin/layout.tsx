import { AdminShell } from "@/components/admin/admin-shell";
import { requireRole } from "@/lib/auth";

export default async function Layout({ children }: LayoutProps<"/admin">) {
  return <AdminShell viewer={await requireRole("admin")}>{children}</AdminShell>;
}
