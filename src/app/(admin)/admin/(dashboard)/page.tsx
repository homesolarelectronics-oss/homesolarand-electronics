import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin/auth";
import { can } from "@/lib/admin/permissions";
import { adminLandingPath } from "@/lib/admin/redirect";
import OverviewPage from "./overview-client";

export const instant = false;

export default async function DashboardPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  if (session.forcePasswordChange) redirect("/admin/change-password");
  if (!can(session.role, "dashboard:read")) {
    redirect(adminLandingPath(session.role));
  }
  return <OverviewPage />;
}
