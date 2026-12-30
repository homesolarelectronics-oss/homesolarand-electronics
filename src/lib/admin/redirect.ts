import { can, type AdminRole } from "@/lib/admin/permissions";

export function safeAdminRedirect(value: string | null | undefined) {
  if (!value) return "/admin";
  if (!value.startsWith("/admin") || value.startsWith("//") || value.includes("\\")) return "/admin";
  if (value.startsWith("/admin/login") || value.startsWith("/admin/forgot-password")) return "/admin";
  return value;
}

/** The first admin page a role is allowed to open after signing in. */
export function adminLandingPath(role: AdminRole): string {
  if (can(role, "dashboard:read")) return "/admin";
  if (can(role, "price_entry:read")) return "/admin/price-entry";
  if (can(role, "stock:read")) return "/admin/stock";
  return "/admin/login";
}
