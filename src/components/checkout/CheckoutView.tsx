"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, ShoppingBag } from "lucide-react";
import { Price } from "@/components/currency/Price";
import { PlaceOrderMark } from "@/components/checkout/PlaceOrderMark";
import { ProductThumb } from "@/components/product/ProductThumb";
import {
  DocumentHeader,
  type DocumentSeller,
} from "@/components/document/DocumentHeader";
import {
  RWANDA_PROVINCES,
  getDistricts,
  getSectors,
} from "@/lib/rwanda-locations";
import { DELIVERY_TIME_SLOTS, DELIVERY_SCHEDULE_MAX_DAYS } from "@/lib/delivery-slots";
import { zonedCalendarDate, zonedDateKey } from "@/lib/time";
import { checkoutSchema } from "@/schemas/checkout";
import {
  CHECKOUT_PAYMENT_LABELS,
  type CheckoutPaymentMethod,
  type CheckoutPaymentOption,
} from "@/lib/payment-methods";
import type { CartResponse } from "@/types";

type DeliveryLocation = {
  name: string;
  province: string;
  sectors: string[];
};

type CustomerPrefill = {
  name: string;
  email: string;
  phone: string;
};

type CheckoutValues = {
  name: string;
  email: string;
  phone: string;
  province: string;
  district: string;
  sector: string;
  address: string;
  landmark: string;
  timeSlot: string;
  preferredDate: string;
  notes: string;
};

type CheckoutViewProps = {
  initialCart: CartResponse;
  /** Set when arriving from a Buy Now click, so the cart gate can fire. */
  buyProductId?: string | null;
  buyVariantSku?: string | null;
  locations: DeliveryLocation[];
  customer: CustomerPrefill | null;
  orderingAvailable: boolean;
  helperText: string;
  paymentOptions: CheckoutPaymentOption[];
  supportEmail: string;
  supportPhone: string;
  seller: DocumentSeller;
};

const STORAGE_KEY = "homesolar.checkout";
const FIELD_ORDER = [
  "customer.name",
  "customer.email",
  "customer.phone",
  "delivery.province",
  "delivery.district",
  "delivery.sector",
  "delivery.address",
  "delivery.landmark",
  "delivery.timeSlot",
  "delivery.preferredDate",
];
const FIELD_NAMES: Record<string, string> = {
  "customer.name": "customer.name",
  "customer.email": "customer.email",
  "customer.phone": "customer.phone",
  "delivery.province": "delivery.province",
  "delivery.district": "delivery.district",
  "delivery.sector": "delivery.sector",
  "delivery.address": "delivery.address",
  "delivery.landmark": "delivery.landmark",
  "delivery.timeSlot": "delivery.timeSlot",
  "delivery.preferredDate": "delivery.preferredDate",
  notes: "notes",
};
const ERROR_KEYS: Record<keyof CheckoutValues, string> = {
  name: "customer.name",
  email: "customer.email",
  phone: "customer.phone",
  province: "delivery.province",
  district: "delivery.district",
  sector: "delivery.sector",
  address: "delivery.address",
  landmark: "delivery.landmark",
  timeSlot: "delivery.timeSlot",
  preferredDate: "delivery.preferredDate",
  notes: "notes",
};

const inputClass = (invalid: boolean) =>
  `h-11 w-full rounded-full border bg-white px-3 text-[13px] text-ink outline-none transition-colors placeholder:text-muted focus:border-brand ${
    invalid ? "border-danger" : "border-line"
  }`;

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-[11px] text-danger">
      {message}
    </p>
  );
}

export function CheckoutView({
  initialCart,
  buyProductId,
  buyVariantSku,
  locations,
  customer,
  orderingAvailable,
  helperText,
  paymentOptions,
  supportEmail,
  supportPhone,
  seller,
}: CheckoutViewProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const idempotencyKey = useRef<string | null>(null);
  const [quote, setQuote] = useState<CartResponse>(initialCart);
  const [values, setValues] = useState<CheckoutValues>({
    name: customer?.name ?? "",
    email: customer?.email ?? "",
    phone: customer?.phone ?? "",
    province: "",
    district: "",
    sector: "",
    address: "",
    landmark: "",
    timeSlot: "",
    preferredDate: "",
    notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [restored, setRestored] = useState(false);
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [ebm, setEbm] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<CheckoutPaymentMethod>(
    paymentOptions[0]?.value ?? "cash_on_delivery",
  );

  // Buy Now hands off via /checkout?buy=1&product=…&variant=…
  const buyContext = useMemo<{ productId: string; variantSku: string | null } | null>(() => {
    if (!buyProductId) return null;
    return { productId: buyProductId, variantSku: buyVariantSku ?? null };
  }, [buyProductId, buyVariantSku]);

  // Identifies the line that was just purchased. Matching is on product id
  // only: the cart assigns a variant SKU even when the caller did not request
  // one, so a variant comparison here can misidentify the purchased line and
  // delete it along with the other saved items.
  const isBoughtItem = (item: { product: { id: string } }) =>
    Boolean(buyContext) && item.product.id === buyContext!.productId;

  const [cartGate, setCartGate] = useState<"pending" | "resolved">(() => {
    if (!buyContext) return "resolved";
    // Only worth asking when there are other saved items alongside the purchase.
    const others = initialCart.items.filter((item) => !isBoughtItem(item));
    return others.length ? "pending" : "resolved";
  });
  const [gateBusy, setGateBusy] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);

  useEffect(() => {
    if (!idempotencyKey.current) {
      idempotencyKey.current = crypto.randomUUID();
    }
  }, []);

  useEffect(() => {
    if (customer) {
      const timer = window.setTimeout(() => setRestored(true), 0);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (!stored) return;
        const parsed = JSON.parse(stored) as Partial<CheckoutValues> & { paymentMethod?: string };
        const province =
          typeof parsed.province === "string" &&
          locations.some((entry) => entry.province === parsed.province)
            ? parsed.province
            : "";
        const location = locations.find(
          (entry) =>
            entry.name === parsed.district && (!province || entry.province === province),
        );
        if (
          typeof parsed.paymentMethod === "string" &&
          paymentOptions.some((option) => option.value === parsed.paymentMethod)
        ) {
          setPaymentMethod(parsed.paymentMethod as CheckoutPaymentMethod);
        }
        setValues((current) => ({
          name: typeof parsed.name === "string" ? parsed.name : current.name,
          email: typeof parsed.email === "string" ? parsed.email : current.email,
          phone: typeof parsed.phone === "string" ? parsed.phone : current.phone,
          province: location?.province ?? province,
          district: location ? location.name : "",
          sector:
            location && typeof parsed.sector === "string" && location.sectors.includes(parsed.sector)
              ? parsed.sector
              : "",
          address: typeof parsed.address === "string" ? parsed.address : current.address,
          landmark: typeof parsed.landmark === "string" ? parsed.landmark : current.landmark,
          timeSlot:
            typeof parsed.timeSlot === "string" &&
            DELIVERY_TIME_SLOTS.some((slot) => slot.id === parsed.timeSlot)
              ? parsed.timeSlot
              : "",
          preferredDate:
            typeof parsed.preferredDate === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(parsed.preferredDate)
              ? parsed.preferredDate
              : "",
          notes: typeof parsed.notes === "string" ? parsed.notes : current.notes,
        }));
      } catch {
        return;
      } finally {
        setRestored(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [customer, locations, paymentOptions]);

  useEffect(() => {
    if (!restored || customer) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...values, paymentMethod }));
    } catch {
      return;
    }
  }, [values, paymentMethod, restored, customer]);

  useEffect(() => {
    const location = locations.find(
      (entry) => entry.name === values.district && entry.province === values.province,
    );

    let active = true;
    const params = new URLSearchParams();
    if (location) {
      params.set("district", location.name);
      params.set("province", location.province);
    }
    if (ebm) params.set("ebm", "1");
    const query = params.toString();
    fetch(query ? `/api/cart?${query}` : "/api/cart", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: CartResponse | null) => {
        if (active && data) setQuote(data);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [values.district, values.province, locations, ebm]);

  // Drop the buy=1 params from the address bar so a refresh doesn't re-ask.
  const cleanBuyParams = () => {
    try {
      const url = new URL(window.location.href);
      ["buy", "product", "variant"].forEach((key) => url.searchParams.delete(key));
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      return;
    }
  };

  const resolveCartGate = async (includeOthers: boolean) => {
    if (!buyContext) {
      setCartGate("resolved");
      return;
    }

    if (includeOthers) {
      setCartGate("resolved");
      cleanBuyParams();
      return;
    }

    setGateBusy(true);
    setGateError(null);
    try {
      const others = initialCart.items.filter((item) => !isBoughtItem(item));
      for (const item of others) {
        const params = new URLSearchParams({ productId: item.product.id });
        if (item.variant?.sku) params.set("variantSku", item.variant.sku);
        const response = await fetch(`/api/cart?${params.toString()}`, { method: "DELETE" });
        if (!response.ok) throw new Error("Unable to update the cart");
      }
      const refreshed = await fetch("/api/cart", { cache: "no-store" });
      if (refreshed.ok) {
        const data = (await refreshed.json()) as CartResponse;
        setQuote(data);
      }
      window.dispatchEvent(new Event("cart:changed"));
      setCartGate("resolved");
      cleanBuyParams();
    } catch {
      setGateError("Those items could not be removed. Try again.");
    } finally {
      setGateBusy(false);
    }
  };

  const update = (field: keyof CheckoutValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    const key = ERROR_KEYS[field];
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const focusFirstError = (fieldErrors: Record<string, string>) => {
    const first = FIELD_ORDER.find((field) => fieldErrors[field]);
    if (!first) {
      errorRef.current?.focus();
      return;
    }
    const element = formRef.current?.querySelector<HTMLElement>(
      `[name="${FIELD_NAMES[first]}"]`,
    );
    element?.focus();
  };

  const onChange = (field: "province" | "district" | "sector", value: string) => {
    setValues((current) => {
      const next = { ...current, [field]: value };
      if (field === "province") {
        next.district = "";
        next.sector = "";
      } else if (field === "district") {
        next.sector = "";
      }
      return next;
    });
    setErrors((current) => {
      const keys =
        field === "province"
          ? [ERROR_KEYS.province, ERROR_KEYS.district, ERROR_KEYS.sector]
          : field === "district"
            ? [ERROR_KEYS.district, ERROR_KEYS.sector]
            : [ERROR_KEYS.sector];
      const next = { ...current };
      for (const key of keys) delete next[key];
      return next;
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const honeypot =
      (event.currentTarget.elements.namedItem("website") as HTMLInputElement | null)?.value ?? "";
    if (!idempotencyKey.current) idempotencyKey.current = crypto.randomUUID();

    const parsed = checkoutSchema.safeParse({
      idempotencyKey: idempotencyKey.current,
      customer: {
        name: values.name,
        email: values.email,
        phone: values.phone,
      },
      delivery: {
        province: values.province,
        district: values.district,
        sector: values.sector,
        address: values.address,
        landmark: values.landmark,
        timeSlot: values.timeSlot,
        preferredDate: values.preferredDate,
      },
      notes: values.notes,
      paymentMethod,
      whatsappOptIn,
      ebm,
      honeypot,
    });

    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const path = issue.path.join(".");
        if (path === "honeypot") continue;
        if (!fieldErrors[path]) fieldErrors[path] = issue.message;
      }
      setErrors(fieldErrors);
      setFormError("Check the highlighted fields before continuing.");
      focusFirstError(fieldErrors);
      return;
    }

    if (!orderingAvailable) {
      setFormError(
        "Ordering is temporarily unavailable. Please contact us using the details beside the summary.",
      );
      errorRef.current?.focus();
      return;
    }

    const popup = window.open("about:blank", "_blank");
    if (popup) popup.opener = null;

    setSubmitting(true);
    setErrors({});
    setFormError(null);

    try {
      const response = await fetch("/api/checkout/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await response.json().catch(() => null)) as
        | {
            orderNumber?: string;
            token?: string;
            whatsappUrl?: string;
            error?: string;
            details?: Array<{ path: string; message: string }> | Record<string, string>;
          }
        | null;

      if (!response.ok || !data?.orderNumber || !data.token || !data.whatsappUrl) {
        popup?.close();
        const fieldErrors: Record<string, string> = {};
        if (Array.isArray(data?.details)) {
          for (const detail of data.details) {
            if (!fieldErrors[detail.path]) fieldErrors[detail.path] = detail.message;
          }
        } else if (data?.details && typeof data.details === "object") {
          for (const [path, message] of Object.entries(data.details)) {
            if (typeof message === "string") fieldErrors[path] = message;
          }
        }
        setErrors(fieldErrors);
        setFormError(
          data?.error ?? "The order could not be saved. Check your details and try again.",
        );
        setSubmitting(false);
        if (Object.keys(fieldErrors).length) {
          focusFirstError(fieldErrors);
        } else {
          errorRef.current?.focus();
        }
        return;
      }

      const confirmation = `/order/${encodeURIComponent(data.orderNumber)}?t=${encodeURIComponent(
        data.token,
      )}`;
      if (popup) {
        popup.location.href = data.whatsappUrl;
      }
      router.push(confirmation);
    } catch {
      popup?.close();
      setFormError("The order could not be saved. Check your connection and try again.");
      setSubmitting(false);
      errorRef.current?.focus();
    }
  };

  const provinces = RWANDA_PROVINCES.map((p) => p.name);
  const districtOptions = useMemo(
    () => getDistricts(values.province).map((name) => ({ name })),
    [values.province],
  );
  const selectedLocation =
    districtOptions.find((entry) => entry.name === values.district) ?? null;
  const addressInvalid = Boolean(errors["delivery.address"]);
  const scheduleMinDate = zonedDateKey(new Date());
  const scheduleMaxDate = (() => {
    const date = zonedCalendarDate(new Date());
    date.setUTCDate(date.getUTCDate() + DELIVERY_SCHEDULE_MAX_DAYS);
    return date.toISOString().slice(0, 10);
  })();
  const scheduleSummary = [
    values.preferredDate || "",
    DELIVERY_TIME_SLOTS.find((slot) => slot.id === values.timeSlot)
      ? `${DELIVERY_TIME_SLOTS.find((slot) => slot.id === values.timeSlot)?.label} (${DELIVERY_TIME_SLOTS.find((slot) => slot.id === values.timeSlot)?.window})`
      : "",
  ]
    .filter(Boolean)
    .join(", ");


  if (cartGate === "pending") {
    const boughtItem = initialCart.items.find((item) => isBoughtItem(item));
    const otherItems = initialCart.items.filter((item) => !isBoughtItem(item));

    return (
      <section
        className="border border-line bg-white p-6 shadow-[0_18px_50px_-32px_rgba(11,31,58,0.35)] sm:p-10 print:border-0 print:p-0 print:shadow-none"
        data-testid="cart-gate"
      >
        <DocumentHeader
          seller={seller}
          title="Invoice"
          subtitle="Checkout preview"
          note="Your final invoice is issued with this logo after you place your order."
        />
        <div className="mt-8 flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-pale text-brand">
            <ShoppingBag className="h-5 w-5" strokeWidth={1.8} />
          </span>
          <div>
            <h2 className="text-[19px] font-semibold text-ink">Add your saved cart items too?</h2>
            <p className="mt-1 text-[13px] leading-6 text-muted">
              You are checking out{" "}
              <span className="font-medium text-ink">{boughtItem?.product.name ?? "this item"}</span>
              . Your cart also holds {otherItems.length}{" "}
              {otherItems.length === 1 ? "other item" : "other items"} — decide whether they come
              with this order.
            </p>
          </div>
        </div>

        <div className="mt-5 border-y border-line py-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            Currently in your cart
          </h3>
          <ul className="mt-3 space-y-3">
            {initialCart.items.map((item) => {
              const isBought = isBoughtItem(item);
              return (
                <li key={item.key} className="flex items-start gap-3">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-tile">
                    <ProductThumb src={item.product.image} alt={item.product.name} sizes="48px" className="object-contain" />
                  </div>
                  <div className="min-w-0 flex-1 text-[12px]">
                    <p className="truncate font-medium text-ink">
                      {item.product.name}
                      {isBought ? (
                        <span className="ml-2 rounded-full bg-brand-pale px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-brand">
                          Buying now
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-muted">
                      Qty {item.quantity} · {item.variant?.color || item.product.category?.name}
                    </p>
                  </div>
                  <span className="whitespace-nowrap font-medium text-ink">
                    <Price value={item.lineTotal} />
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {gateError ? (
          <div className="mt-4 flex items-start gap-2.5 border border-danger/30 bg-danger-pale px-4 py-3 text-[12px] leading-5 text-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
            <span>{gateError}</span>
          </div>
        ) : null}

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => void resolveCartGate(true)}
            disabled={gateBusy}
            className="flex h-12 flex-1 items-center justify-center rounded-full bg-brand px-6 text-[13px] font-semibold text-white transition-colors hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-50"
          >
            Yes, add them to this order
          </button>
          <button
            type="button"
            onClick={() => void resolveCartGate(false)}
            disabled={gateBusy}
            className="flex h-12 flex-1 items-center justify-center rounded-full border border-line bg-white px-6 text-[13px] font-semibold text-ink transition-colors hover:border-ink hover:text-brand disabled:cursor-not-allowed disabled:opacity-50"
          >
            {gateBusy ? "Updating…" : "No, just this item"}
          </button>
        </div>
        <p className="mt-3 text-[11px] leading-5 text-muted">
          Choosing “No” keeps only the item you just bought in this order. The other items stay
          saved in your cart for later.
        </p>

        <div className="mt-6 flex items-center justify-between border-t border-line pt-4 text-[12px]">
          <span className="text-muted">
            {initialCart.items.length} {initialCart.items.length === 1 ? "item" : "items"} ·{" "}
            {initialCart.count} units
          </span>
          <span className="font-semibold text-ink">
            If you keep everything: <Price value={initialCart.total} />
          </span>
        </div>
      </section>
    );
  }

  return (
    <section className="border border-line bg-white p-6 shadow-[0_18px_50px_-32px_rgba(11,31,58,0.35)] sm:p-10 print:border-0 print:p-0 print:shadow-none">
      <DocumentHeader
        seller={seller}
        title="Invoice"
        subtitle="Checkout preview"
        note="Your final invoice is issued with this logo after you place your order."
      />

      <form ref={formRef} onSubmit={(event) => void handleSubmit(event)} noValidate className="mt-8">
        <div
          ref={errorRef}
          tabIndex={-1}
          aria-live="polite"
          className={formError ? "mb-6 outline-none" : "sr-only"}
        >
          {formError ? (
            <div className="flex items-start gap-2.5 border border-danger/30 bg-danger-pale px-4 py-3 text-[12px] leading-5 text-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
              <span>{formError}</span>
            </div>
          ) : null}
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          <section>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy">
              Billed to
            </h2>
            <p className="mt-1 text-[11px] text-muted">
              We use these details only to confirm and deliver this order.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="customer.name" className="text-[12px] font-medium text-ink">
                  Full name
                </label>
                <input
                  id="customer.name"
                  name="customer.name"
                  value={values.name}
                  onChange={(event) => update("name", event.target.value)}
                  autoComplete="name"
                  aria-invalid={Boolean(errors["customer.name"])}
                  aria-describedby={errors["customer.name"] ? "customer.name-error" : undefined}
                  className={`mt-1.5 ${inputClass(Boolean(errors["customer.name"]))}`}
                />
                <FieldError id="customer.name-error" message={errors["customer.name"]} />
              </div>
              <div>
                <label htmlFor="customer.phone" className="text-[12px] font-medium text-ink">
                  Phone number
                </label>
                <input
                  id="customer.phone"
                  name="customer.phone"
                  type="tel"
                  inputMode="tel"
                  value={values.phone}
                  onChange={(event) => update("phone", event.target.value)}
                  autoComplete="tel"
                  placeholder="+250 788 000 000"
                  aria-invalid={Boolean(errors["customer.phone"])}
                  aria-describedby={errors["customer.phone"] ? "customer.phone-error" : undefined}
                  className={`mt-1.5 ${inputClass(Boolean(errors["customer.phone"]))}`}
                />
                <FieldError id="customer.phone-error" message={errors["customer.phone"]} />
              </div>
              <div>
                <label htmlFor="customer.email" className="text-[12px] font-medium text-ink">
                  Email address
                </label>
                <input
                  id="customer.email"
                  name="customer.email"
                  type="email"
                  value={values.email}
                  onChange={(event) => update("email", event.target.value)}
                  autoComplete="email"
                  aria-invalid={Boolean(errors["customer.email"])}
                  aria-describedby={errors["customer.email"] ? "customer.email-error" : undefined}
                  className={`mt-1.5 ${inputClass(Boolean(errors["customer.email"]))}`}
                />
                <FieldError id="customer.email-error" message={errors["customer.email"]} />
              </div>
            </div>
          </section>

          <section className="lg:border-l lg:border-line lg:pl-8">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy">
              Deliver to
            </h2>
            <p className="mt-1 text-[11px] text-muted">
              Choose the province, district and sector where the order should be delivered.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="delivery.province" className="text-[12px] font-medium text-ink">
                  Province
                </label>
                <select
                  id="delivery.province"
                  name="delivery.province"
                  value={values.province}
                  onChange={(event) => onChange("province", event.target.value)}
                  aria-invalid={Boolean(errors["delivery.province"])}
                  aria-describedby={
                    errors["delivery.province"] ? "delivery.province-error" : undefined
                  }
                  className={`mt-1.5 ${inputClass(Boolean(errors["delivery.province"]))}`}
                >
                  <option value="">Select province</option>
                  {provinces.map((province) => (
                    <option key={province} value={province}>
                      {province}
                    </option>
                  ))}
                </select>
                <FieldError id="delivery.province-error" message={errors["delivery.province"]} />
              </div>
              <div>
                <label htmlFor="delivery.district" className="text-[12px] font-medium text-ink">
                  District
                </label>
                <select
                  id="delivery.district"
                  name="delivery.district"
                  value={values.district}
                  onChange={(event) => onChange("district", event.target.value)}
                  disabled={!values.province}
                  aria-invalid={Boolean(errors["delivery.district"])}
                  aria-describedby={
                    errors["delivery.district"] ? "delivery.district-error" : undefined
                  }
                  className={`mt-1.5 ${inputClass(Boolean(errors["delivery.district"]))} disabled:bg-tile disabled:text-muted`}
                >
                  <option value="">
                    {values.province ? "Select district" : "Choose a province first"}
                  </option>
                  {districtOptions.map((location) => (
                    <option key={location.name} value={location.name}>
                      {location.name}
                    </option>
                  ))}
                </select>
                <FieldError id="delivery.district-error" message={errors["delivery.district"]} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="delivery.sector" className="text-[12px] font-medium text-ink">
                  Sector
                </label>
                <select
                  id="delivery.sector"
                  name="delivery.sector"
                  value={values.sector}
                  onChange={(event) => onChange("sector", event.target.value)}
                  disabled={!selectedLocation}
                  aria-invalid={Boolean(errors["delivery.sector"])}
                  aria-describedby={
                    errors["delivery.sector"] ? "delivery.sector-error" : undefined
                  }
                  className={`mt-1.5 ${inputClass(Boolean(errors["delivery.sector"]))} disabled:bg-tile disabled:text-muted`}
                >
                  <option value="">
                    {selectedLocation ? "Select sector" : "Choose a district first"}
                  </option>
                  {getSectors(values.province, values.district).map((sector) => (
                    <option key={sector} value={sector}>
                      {sector}
                    </option>
                  ))}
                </select>
                <FieldError id="delivery.sector-error" message={errors["delivery.sector"]} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="delivery.address" className="text-[12px] font-medium text-ink">
                  Delivery address
                </label>
                <textarea
                  id="delivery.address"
                  name="delivery.address"
                  rows={2}
                  value={values.address}
                  onChange={(event) => update("address", event.target.value)}
                  autoComplete="street-address"
                  placeholder="Street, house number, or plot"
                  aria-invalid={addressInvalid}
                  aria-describedby={addressInvalid ? "delivery.address-error" : undefined}
                  className={`mt-1.5 w-full resize-y rounded-full border bg-white px-3 py-2.5 text-[13px] text-ink outline-none transition-colors placeholder:text-muted focus:border-brand ${
                    addressInvalid ? "border-danger" : "border-line"
                  }`}
                />
                <FieldError id="delivery.address-error" message={errors["delivery.address"]} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="delivery.landmark" className="text-[12px] font-medium text-ink">
                  Nearby landmark <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="delivery.landmark"
                  name="delivery.landmark"
                  value={values.landmark}
                  onChange={(event) => update("landmark", event.target.value)}
                  placeholder="Church, school, or shop nearby"
                  aria-invalid={Boolean(errors["delivery.landmark"])}
                  aria-describedby={
                    errors["delivery.landmark"] ? "delivery.landmark-error" : undefined
                  }
                  className={`mt-1.5 ${inputClass(Boolean(errors["delivery.landmark"]))}`}
                />
                <FieldError id="delivery.landmark-error" message={errors["delivery.landmark"]} />
              </div>
              <div>
                <label htmlFor="delivery.preferredDate" className="text-[12px] font-medium text-ink">
                  Preferred delivery date <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="delivery.preferredDate"
                  name="delivery.preferredDate"
                  type="date"
                  min={scheduleMinDate}
                  max={scheduleMaxDate}
                  value={values.preferredDate}
                  onChange={(event) => update("preferredDate", event.target.value)}
                  aria-invalid={Boolean(errors["delivery.preferredDate"])}
                  aria-describedby={
                    errors["delivery.preferredDate"] ? "delivery.preferredDate-error" : undefined
                  }
                  className={`mt-1.5 ${inputClass(Boolean(errors["delivery.preferredDate"]))}`}
                />
                <FieldError
                  id="delivery.preferredDate-error"
                  message={errors["delivery.preferredDate"]}
                />
              </div>
              <div>
                <label htmlFor="delivery.timeSlot" className="text-[12px] font-medium text-ink">
                  Preferred time slot <span className="font-normal text-muted">(optional)</span>
                </label>
                <select
                  id="delivery.timeSlot"
                  name="delivery.timeSlot"
                  value={values.timeSlot}
                  onChange={(event) => update("timeSlot", event.target.value)}
                  aria-invalid={Boolean(errors["delivery.timeSlot"])}
                  aria-describedby={
                    errors["delivery.timeSlot"] ? "delivery.timeSlot-error" : undefined
                  }
                  className={`mt-1.5 ${inputClass(Boolean(errors["delivery.timeSlot"]))}`}
                >
                  <option value="">Any time</option>
                  {DELIVERY_TIME_SLOTS.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.label} ({slot.window})
                    </option>
                  ))}
                </select>
                <FieldError
                  id="delivery.timeSlot-error"
                  message={errors["delivery.timeSlot"]}
                />
              </div>
            </div>
          </section>
        </div>

        <section className="mt-8">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy">
            Payment method
          </h2>
          {paymentOptions.length ? (
            <>
              <p className="mt-1 text-[11px] text-muted">
                Choose how you would like to pay. Our team confirms the details on WhatsApp before dispatch.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {paymentOptions.map((option) => {
                  const selected = paymentMethod === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer items-start gap-3 rounded-[5px] border p-3 text-[12px] transition-colors ${
                        selected ? "border-brand bg-brand-pale/50" : "border-line bg-white hover:border-brand/50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={option.value}
                        checked={selected}
                        onChange={() => {
                          setPaymentMethod(option.value);
                          setErrors((current) => {
                            if (!current.paymentMethod) return current;
                            const next = { ...current };
                            delete next.paymentMethod;
                            return next;
                          });
                        }}
                        className="mt-0.5 h-4 w-4 shrink-0"
                      />
                      <span>
                        <span className="block font-semibold text-ink">{option.label}</span>
                        <span className="mt-0.5 block text-[11px] leading-5 text-muted">{option.description}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <FieldError id="paymentMethod-error" message={errors.paymentMethod} />
            </>
          ) : (
            <p className="mt-1 text-[11px] leading-5 text-muted">
              No payment method is enabled for checkout yet. Our team will confirm payment with you on WhatsApp.
            </p>
          )}
        </section>

        <section className="mt-8">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy">
              Order items
            </h2>
            <Link
              href="/cart"
              className="text-[11px] text-muted underline underline-offset-2 hover:text-ink print:hidden"
            >
              Edit cart
            </Link>
          </div>
          <div className="mt-3 overflow-x-auto border border-line">
            <table className="w-full min-w-[540px] text-left text-[12px]">
              <thead className="bg-tile text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Item
                  </th>
                  <th scope="col" className="px-3 py-3 text-center">
                    Qty
                  </th>
                  <th scope="col" className="px-3 py-3 text-right">
                    Unit price
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Line total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {quote.items.map((item) => (
                  <tr key={item.key} className="align-top">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-tile">
                          <ProductThumb src={item.product.image} alt={item.product.name} sizes="44px" className="object-contain" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-ink">{item.product.name}</p>
                          <p className="mt-0.5 text-[11px] text-muted">
                            {item.variant
                              ? [item.variant.color, item.variant.size].filter(Boolean).join(" · ")
                              : item.product.category.name}
                            {item.variant &&
                            (item.variant.color || item.variant.size) &&
                            item.product.category.name
                              ? " · "
                              : ""}
                            {item.variant ? item.product.category.name : ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center font-medium text-ink">
                      {item.quantity}
                    </td>
                    <td className="px-3 py-3 text-right text-ink">
                      <Price value={item.unitPrice} />
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-ink">
                      <Price value={item.lineTotal} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_330px]">
          <div className="space-y-5">
            <section>
              <label htmlFor="notes" className="text-[12px] font-medium text-ink">
                Notes <span className="font-normal text-muted">(optional)</span>
              </label>
              <textarea
                id="notes"
                name="notes"
                rows={3}
                value={values.notes}
                onChange={(event) => update("notes", event.target.value)}
                placeholder="Delivery instructions or anything the team should know."
                aria-invalid={Boolean(errors.notes)}
                aria-describedby={errors.notes ? "notes-error" : undefined}
                className={`mt-1.5 w-full resize-y rounded-full border bg-white px-3 py-2.5 text-[13px] text-ink outline-none transition-colors placeholder:text-muted focus:border-brand ${
                  errors.notes ? "border-danger" : "border-line"
                }`}
              />
              <FieldError id="notes-error" message={errors.notes} />
            </section>

            <label className="flex items-start gap-3 rounded-full border border-brand/25 bg-brand-pale/50 p-4 text-[12px] leading-5 text-ink">
              <input
                type="checkbox"
                checked={ebm}
                onChange={(event) => setEbm(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0"
              />
              <span>
                <span className="font-semibold">Request an EBM receipt</span>
                <span className="mt-0.5 block text-[11px] leading-5 text-muted">
                  Adds {quote.taxRate > 0 ? quote.taxRate : 18}% VAT to your order and gives you an
                  RRA electronic billing receipt showing the VAT amount.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3 text-[12px] leading-5 text-ink">
              <input
                type="checkbox"
                checked={whatsappOptIn}
                onChange={(event) => setWhatsappOptIn(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0"
              />
              <span>
                Send order updates on WhatsApp
                <span className="mt-0.5 block text-[11px] leading-5 text-muted">
                  We use your number for order confirmations, delivery updates and invoices. You
                  can ask us to stop at any time.
                </span>
              </span>
            </label>

            <div className="hidden" aria-hidden="true">
              <label htmlFor="website">Website</label>
              <input id="website" name="website" tabIndex={-1} autoComplete="off" />
            </div>
          </div>

          <aside className="h-fit border border-line bg-tile/60 p-5">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-navy">
              Invoice summary
            </h2>
            <dl className="mt-4 space-y-3 text-[12px]">
              <div className="flex justify-between gap-4 text-muted">
                <dt>Subtotal</dt>
                <dd className="text-ink">
                  <Price value={quote.subtotal} />
                </dd>
              </div>
              {quote.campaignDiscount > 0 ? (
                <div className="flex justify-between gap-4 text-muted">
                  <dt>Campaign discount</dt>
                  <dd className="text-success">
                    −<Price value={quote.campaignDiscount} />
                  </dd>
                </div>
              ) : null}
              {quote.couponDiscount > 0 ? (
                <div className="flex justify-between gap-4 text-muted">
                  <dt>Coupon {quote.coupon ? `(${quote.coupon.code})` : ""}</dt>
                  <dd className="text-success">
                    −<Price value={quote.couponDiscount} />
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 text-muted">
                <dt>Shipping</dt>
                <dd className="text-ink">
                  {quote.shippingPending ? (
                    "Calculated next"
                  ) : quote.freeShipping || quote.shipping === 0 ? (
                    "Free"
                  ) : (
                    <Price value={quote.shipping} />
                  )}
                </dd>
              </div>
              {quote.taxAdded && quote.tax > 0 ? (
                <div className="flex justify-between gap-4 text-muted">
                  <dt>VAT added ({quote.taxRate || 18}%)</dt>
                  <dd className="text-ink">
                    <Price value={quote.tax} />
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4 border-t border-line pt-3 text-[15px] font-semibold text-ink">
                <dt>Total</dt>
                <dd>
                  <Price value={quote.total} />
                </dd>
              </div>
              {paymentOptions.length ? (
                <div className="flex justify-between gap-4 border-t border-line pt-3 text-muted">
                  <dt>Payment</dt>
                  <dd className="text-ink">{CHECKOUT_PAYMENT_LABELS[paymentMethod]}</dd>
                </div>
              ) : null}
              {scheduleSummary ? (
                <div className="flex justify-between gap-4 text-muted">
                  <dt>Delivery preference</dt>
                  <dd className="text-right text-ink">{scheduleSummary}</dd>
                </div>
              ) : null}
            </dl>
            <p className="mt-3 text-[11px] leading-5 text-muted">
              Shipping is added after you choose a province and district. The final total and
              invoice are generated on the server when you place your order.
            </p>
          </aside>
        </div>

        <div className="mt-10 border-t border-line pt-7 text-center print:hidden">
          {orderingAvailable ? (
            <p className="mx-auto max-w-[460px] text-[12px] leading-5 text-muted">
              {helperText}
            </p>
          ) : (
            <div className="mx-auto max-w-[460px] border border-warning/30 bg-warning-pale px-4 py-3 text-left text-[12px] leading-5 text-warning">
              <p>Ordering is temporarily unavailable. Please contact us.</p>
              <p className="mt-1">
                <a href={`tel:${supportPhone}`} className="underline underline-offset-2">
                  {supportPhone}
                </a>
                {" · "}
                <a href={`mailto:${supportEmail}`} className="underline underline-offset-2">
                  {supportEmail}
                </a>
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !orderingAvailable}
            className="mx-auto mt-4 flex h-14 w-full max-w-[420px] items-center justify-center gap-2.5 rounded-full border border-[#e85d10] bg-[#ff6b1a] px-8 text-[14px] font-bold tracking-[0.04em] text-[#111111] shadow-[0_10px_28px_rgba(245,158,11,0.35)] transition-[transform,box-shadow,background-color] hover:-translate-y-px hover:bg-[#e85d10] hover:shadow-[0_14px_32px_rgba(217,119,6,0.4)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff6b1a] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
          >
            {submitting ? (
              <Loader2 className="h-5 w-5 animate-spin" strokeWidth={2} />
            ) : (
              <PlaceOrderMark className="h-5 w-5" />
            )}
            {submitting ? "Saving your order..." : "Place order safely"}
          </button>
        </div>
      </form>
    </section>
  );
}


