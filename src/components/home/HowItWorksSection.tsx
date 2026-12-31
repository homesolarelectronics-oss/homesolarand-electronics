const STEPS = [
  {
    number: "01",
    title: "Find the right product",
    description: "Browse solar systems, electronics, and parts that match what you need.",
    icon: "search",
  },
  {
    number: "02",
    title: "Ask for advice or a quote",
    description: "Chat with us on WhatsApp or contact us if you need help choosing.",
    icon: "chat",
  },
  {
    number: "03",
    title: "Order and get delivery",
    description: "Confirm your order and we deliver your products safely across Rwanda.",
    icon: "delivery",
  },
] as const;

function StepIcon({ name }: { name: (typeof STEPS)[number]["icon"] }) {
  const common = {
    className: "h-8 w-8 text-black",
    viewBox: "0 0 32 32",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    "aria-hidden": true as const,
  };

  switch (name) {
    case "search":
      return (
        <svg {...common}>
          <circle cx="14" cy="14" r="7" stroke="currentColor" strokeWidth="2.2" />
          <path d="M19.5 19.5L26 26" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M11 14H17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M14 11V17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "chat":
      return (
        <svg {...common}>
          <path d="M6 8.5C6 7.11929 7.11929 6 8.5 6H23.5C24.8807 6 26 7.11929 26 8.5V19.5C26 20.8807 24.8807 22 23.5 22H12L7 26V22H8.5C7.11929 22 6 20.8807 6 19.5V8.5Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M10.5 12H21.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M10.5 16H17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "delivery":
      return (
        <svg {...common}>
          <path d="M4 10H18V22H4V10Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M18 14H23L27 18V22H18V14Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="10" cy="24.5" r="2.5" stroke="currentColor" strokeWidth="2" />
          <circle cx="22.5" cy="24.5" r="2.5" stroke="currentColor" strokeWidth="2" />
          <path d="M8 14H14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
  }
}

export function HowItWorksSection() {
  return (
    <section aria-label="How it works" className="py-10 sm:py-14">
      <div className="container-page">
        <div className="max-w-[620px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-ink">
            How it works
          </p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-navy sm:text-[34px]">
            Buying made simple
          </h2>
          <p className="mt-3 text-[15px] leading-7 text-muted">
            From choosing the right product to delivery, we make the process clear and easy.
          </p>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl border border-line bg-white p-6 shadow-[0_4px_14px_rgba(16,24,40,0.04)]"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center justify-center">
                  <StepIcon name={step.icon} />
                </div>
                <span className="text-[13px] font-semibold tracking-[0.12em] text-muted">
                  {step.number}
                </span>
              </div>
              <h3 className="mt-5 text-[22px] font-semibold leading-7 tracking-[-0.01em] text-navy">
                {step.title}
              </h3>
              <p className="mt-2 text-[15px] leading-7 text-muted">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
