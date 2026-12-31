import Link from "next/link";

type Action = {
  label: string;
  description: string;
  href: string;
  icon: "solar" | "chip" | "quote" | "guide" | "support";
};

const ACTIONS: Action[] = [
  {
    label: "Shop Solar",
    description: "Panels, inverters, batteries, and complete solar kits.",
    href: "/category/solar-system",
    icon: "solar",
  },
  {
    label: "Shop Electronics",
    description: "Parts and devices for repairs, projects, and daily use.",
    href: "/category/electronics",
    icon: "chip",
  },
  {
    label: "Get a Quote",
    description: "Send your needs and get the right product and price.",
    href: "/contact",
    icon: "quote",
  },
  {
    label: "Buying Guides",
    description: "Read simple guides before you choose a product.",
    href: "/guides",
    icon: "guide",
  },
  {
    label: "Customer Support",
    description: "Get help before or after your purchase.",
    href: "/contact",
    icon: "support",
  },
];

function ActionIcon({ name }: { name: Action["icon"] }) {
  const common = {
    className: "h-8 w-8 text-black",
    viewBox: "0 0 32 32",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    "aria-hidden": true as const,
  };

  switch (name) {
    case "solar":
      return (
        <svg {...common}>
          <path d="M16 3V7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 25V29" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M3 16H7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M25 16H29" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M6.8 6.8L9.7 9.7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M22.3 22.3L25.2 25.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M25.2 6.8L22.3 9.7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M9.7 22.3L6.8 25.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="16" cy="16" r="5.5" stroke="currentColor" strokeWidth="2.2" />
          <path d="M13.5 16H18.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 13.5V18.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "chip":
      return (
        <svg {...common}>
          <rect x="9" y="9" width="14" height="14" rx="3" stroke="currentColor" strokeWidth="2.2" />
          <path d="M13 13H19V19H13V13Z" stroke="currentColor" strokeWidth="1.8" />
          <path d="M12 5V9M20 5V9M12 23V27M20 23V27M5 12H9M5 20H9M23 12H27M23 20H27" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="16" cy="16" r="1.2" fill="currentColor" />
        </svg>
      );
    case "quote":
      return (
        <svg {...common}>
          <path d="M8 5H20L25 10V27H8V5Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M20 5V10H25" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M12 15H21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M12 19H21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M12 23H17" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "guide":
      return (
        <svg {...common}>
          <path d="M7 7.5C7 6.11929 8.11929 5 9.5 5H25V23H9.5C8.11929 23 7 21.8807 7 20.5V7.5Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M7 20.5C7 19.1193 8.11929 18 9.5 18H25" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M11 10H20" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M11 13.5H17" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "support":
      return (
        <svg {...common}>
          <path d="M16 6C11.5817 6 8 9.58172 8 14V18.5C8 19.8807 9.11929 21 10.5 21H12V15H8.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M23.5 15H20V21H21.5C22.8807 21 24 19.8807 24 18.5V14C24 9.58172 20.4183 6 16 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12.5 25H16C18.4853 25 20.5 22.9853 20.5 20.5V21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
  }
}

export function QuickActionsSection() {
  return (
    <section aria-label="Quick actions" className="py-8 sm:py-10">
      <div className="container-page">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {ACTIONS.map((action) => (
            <Link
              key={action.label}
              href={action.href}
              className="group flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-[0_4px_14px_rgba(16,24,40,0.04)] transition-all duration-200 hover:-translate-y-[1px] hover:border-black/20 hover:shadow-[0_10px_28px_rgba(16,24,40,0.08)]"
            >
              <span className="flex shrink-0 items-center justify-center self-center">
                <ActionIcon name={action.icon} />
              </span>
              <span className="min-w-0 flex-1 border-l border-line pl-4">
                <span className="block text-[17px] font-semibold leading-6 tracking-[-0.01em] text-navy">
                  {action.label}
                </span>
                <span className="mt-1 block text-[13px] leading-5 text-muted">
                  {action.description}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
