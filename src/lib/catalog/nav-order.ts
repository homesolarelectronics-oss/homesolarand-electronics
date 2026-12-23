/**
 * Storefront navigation ordering.
 *
 * Every active category comes straight from MongoDB, so categories added,
 * renamed, deactivated or deleted in the admin show up in the navigation
 * without touching code. This module only decides display order: priority
 * categories lead, then admin order and finally name.
 */

/** Categories shown ahead of everything else in the navigation. */
export const NAV_PRIORITY_SLUGS = ["accessories"] as const;

type NavCategoryLike = { slug: string; order?: number; name?: string };

/** Navigation display rank: priority categories first, then menu order, then name. */
export function compareNavCategories(a: NavCategoryLike, b: NavCategoryLike): number {
  const rankA = navPriorityRank(a.slug);
  const rankB = navPriorityRank(b.slug);
  if (rankA !== rankB) return rankA - rankB;
  const orderA = a.order ?? 0;
  const orderB = b.order ?? 0;
  if (orderA !== orderB) return orderA - orderB;
  return (a.name ?? "").localeCompare(b.name ?? "");
}

/** Sorted copy ready for rendering in a navigation surface. */
export function sortNavCategories<T extends NavCategoryLike>(categories: T[]): T[] {
  return [...categories].sort(compareNavCategories);
}

export function navPriorityRank(slug: string | null | undefined): number {
  if (!slug) return Number.MAX_SAFE_INTEGER;
  const index = (NAV_PRIORITY_SLUGS as readonly string[]).indexOf(slug);
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}
