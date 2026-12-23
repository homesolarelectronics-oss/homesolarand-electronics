import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ShowcaseIcon } from "@/components/home/marketplace/icons";
import type { ShowcaseCategoryItem } from "@/lib/marketplace-showcase";

/**
 * Category sidebar. Desktop: a vertical panel that scrolls when the list is
 * longer than the panel. Tablet and mobile: the same list becomes a
 * horizontally scrollable pill row above the cards.
 */
export function CategorySidebar({ items }: { items: ShowcaseCategoryItem[] }) {
  return (
    <nav
      aria-label="Shop categories"
      className="flex h-full flex-col rounded-[12px] bg-tile p-3 md:w-[220px] md:shrink-0 lg:col-span-1 lg:h-[380px] lg:w-auto"
    >
      <ul className="marketplace-scroll flex gap-2 overflow-x-auto pb-1 lg:flex-1 lg:flex-col lg:gap-1 lg:overflow-y-auto lg:overflow-x-hidden lg:pb-0">
        {items.map((item) => (
          <li key={item.id} className="shrink-0 lg:shrink">
            <Link
              href={item.href}
              className="group/row flex items-center gap-3 rounded-[8px] px-3 py-2.5 text-[17px] font-semibold text-ink transition-colors hover:bg-white lg:w-full"
            >
              <ShowcaseIcon
                name={item.icon}
                className="h-[18px] w-[18px] shrink-0 text-ink"
                strokeWidth={2.1}
              />
              <span className="whitespace-nowrap lg:flex-1 lg:whitespace-normal">{item.label}</span>
              <ChevronRight
                className="h-[18px] w-[18px] shrink-0 text-ink transition-transform duration-150 group-hover/row:translate-x-0.5"
                strokeWidth={2.1}
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}