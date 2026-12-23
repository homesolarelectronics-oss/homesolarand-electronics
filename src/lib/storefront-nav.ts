import type { NavLink } from "@/types";

/**
 * Top-level links rendered in the desktop nav row and the mobile menu.
 *
 * Keeps only real destinations and working dropdowns: the logo already covers
 * Home, categories get their own "All categories" menu and mobile rail, About
 * Us lives in the contact row (unless it is a dropdown parent such as Pages),
 * and stale placeholder "#" links from older content are dropped.
 */
export function storefrontNavItems(nav: NavLink[]): NavLink[] {
  return nav.filter((item) => {
    if (item.source === "categories") return false;
    if (item.href === "/") return false;
    if (item.href === "#" && !item.children?.length) return false;
    if (item.href === "/about-us" && !item.children?.length) return false;
    return true;
  });
}
