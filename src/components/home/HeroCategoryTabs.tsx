"use client";

import { useState } from "react";
import Link from "next/link";
import { applyDepartmentFilter, type DepartmentFilter } from "@/lib/home-filter";

const DEPARTMENT_TABS: Array<{ label: string; value: DepartmentFilter }> = [
  { label: "Shop All", value: "all" },
  { label: "Solar System", value: "solar" },
  { label: "Electronics", value: "electronics" },
];

const tabClass =
  "relative pb-2 text-[14px] font-bold tracking-[-0.02em] transition-colors sm:text-[21px] lg:text-[26px]";

export function HeroCategoryTabs() {
  const [active, setActive] = useState("Shop All");

  return (
    <nav
      aria-label="Shop by department"
      className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-2 sm:gap-x-7 lg:gap-x-10"
    >
      {DEPARTMENT_TABS.map((tab) => {
        const isActive = active === tab.label;
        return (
          <button
            key={tab.label}
            type="button"
            onClick={() => {
              setActive(tab.label);
              applyDepartmentFilter(tab.value);
            }}
            className={`${tabClass} ${
              isActive ? "text-amber-ink" : "text-navy hover:text-amber-ink"
            }`}
          >
            {tab.label}
            {isActive ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-amber"
              />
            ) : null}
          </button>
        );
      })}
      <Link href="/guides" className={`${tabClass} text-navy hover:text-amber-ink`}>
        Guides
      </Link>
    </nav>
  );
}
