type Quality = {
  text: string;
  detail: string;
  icon: "shield" | "value" | "delivery" | "care";
};

const ITEMS: Quality[] = [
  {
    text: "Genuine products you can trust",
    detail: "We source reliable solar and electronic products so you get real quality every time.",
    icon: "shield",
  },
  {
    text: "Fair prices with clear value",
    detail: "Simple, honest pricing that helps you choose the right solution for your budget.",
    icon: "value",
  },
  {
    text: "Fast delivery across Rwanda",
    detail: "Your order is handled carefully and delivered quickly where you need it.",
    icon: "delivery",
  },
  {
    text: "Support before and after purchase",
    detail: "Our team helps you choose, buy, and use your products with confidence.",
    icon: "care",
  },
];

function QualityIcon({ name }: { name: Quality["icon"] }) {
  const common = {
    className: "h-11 w-11 text-black",
    viewBox: "0 0 48 48",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    "aria-hidden": true as const,
  };

  switch (name) {
    case "shield":
      return (
        <svg {...common}>
          <path d="M24 6L38 11.5V22.5C38 31.2 32.1 38.4 24 42C15.9 38.4 10 31.2 10 22.5V11.5L24 6Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M18.5 24.5L22.2 28.2L30 20.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M24 11V35" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.28" />
        </svg>
      );
    case "value":
      return (
        <svg {...common}>
          <path d="M10 14.5H24.5L36 26L26 36L10 20V14.5Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="17" cy="20.5" r="1.8" fill="currentColor" />
          <path d="M24.5 14.5L30 9.5L38 12L35.5 20L30 25.5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeOpacity="0.7" />
        </svg>
      );
    case "delivery":
      return (
        <svg {...common}>
          <path d="M7 14H23V31H7V14Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M23 20H31L36 25V31H23V20Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="15" cy="33.5" r="3.5" stroke="currentColor" strokeWidth="2.2" />
          <circle cx="30" cy="33.5" r="3.5" stroke="currentColor" strokeWidth="2.2" />
          <path d="M11 18H19" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M28 23H31.5L33.5 25.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "care":
      return (
        <svg {...common}>
          <path d="M24 36C24 36 10 28.8 10 19.5C10 15.3579 13.3579 12 17.5 12C20.02 12 22.26 13.24 24 15.2C25.74 13.24 27.98 12 30.5 12C34.6421 12 38 15.3579 38 19.5C38 28.8 24 36 24 36Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M24 18V25M20.5 21.5H27.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}

export function QualityTagsSection() {
  return (
    <section aria-label="Why customers choose us" className="py-8 sm:py-10">
      <div className="container-page">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 xl:items-start">
          {ITEMS.map((item, index) => {
            const isSkyBlue = index === 0 || index === 2;
            return (
              <div
                key={item.icon}
                className={`flex items-center gap-4 rounded-2xl border border-line p-5 shadow-[0_4px_14px_rgba(16,24,40,0.04)] ${
                  isSkyBlue ? "bg-[#dff3ff] xl:mt-8" : "bg-[#f5efe6]"
                }`}
              >
                <div className="flex shrink-0 items-center justify-center self-center">
                  <QualityIcon name={item.icon} />
                </div>
                <div className="min-w-0 flex-1 border-l border-black/10 pl-4">
                  <p className="text-[20px]! font-semibold! leading-7! text-navy">
                    {item.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
