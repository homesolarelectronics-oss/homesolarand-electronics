import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/auth";
import { can } from "@/lib/admin/permissions";
import { ADMIN_NAV, PRICE_ENTRY_NAV, canSeeSide } from "@/lib/admin/nav";
import { AdminShell } from "@/components/admin/AdminShell";

export const instant = false;

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  if (session.forcePasswordChange) redirect("/admin/change-password");

  // The price-entry account is a single-purpose portal: its sidebar contains
  // only the price & quantity grid. Every other role sees its normal half.
  const entryOnly = !can(session.role, "dashboard:read") && can(session.role, "price_entry:read");
  const navSource = entryOnly ? PRICE_ENTRY_NAV : ADMIN_NAV;

  // The sidebar is split into two halves; a role only ever sees its own half
  // (the owner sees both), and each link is hidden without its permission.
  const nav = navSource.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => canSeeSide(session.role, group.side) && can(session.role, item.permission),
    ),
  })).filter((group) => group.items.length > 0);

  return (
    <AdminShell session={{ name: session.name, email: session.email, role: session.role }} nav={nav}>
      {children}
    </AdminShell>
  );
}
