"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { ArrowRight, Check, Star } from "lucide-react";
import { ProductIcon } from "@/components/product/ProductIcon";
import { ProductQA } from "@/components/product/ProductQA";
import type { Product, Review } from "@/types";

const REVIEWS_PER_PAGE = 6;

export function ProductDetails({
  product,
  initialReviews,
  initialReviewTotal,
  customerId,
  customerName,
  autoPublish,
  shippingNote,
  supportPhone,
  supportEmail,
}: {
  product: Product;
  initialReviews: Review[];
  initialReviewTotal: number;
  customerId?: string | null;
  customerName?: string | null;
  autoPublish: boolean;
  shippingNote?: string;
  supportPhone?: string;
  supportEmail?: string;
}) {
  const [reviews, setReviews] = useState(initialReviews);
  const [reviewTotal, setReviewTotal] = useState(initialReviewTotal);
  const [page, setPage] = useState(1);
  const [loadingPage, setLoadingPage] = useState(false);
  const [addedCount, setAddedCount] = useState(0);
  const [average, setAverage] = useState(product.ratingAverage);
  const [rating, setRating] = useState(5);
  const [author, setAuthor] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [formState, setFormState] = useState<"idle" | "sending" | "sent">("idle");
  const [formMessage, setFormMessage] = useState("");

  const reviewCount = product.ratingCount + addedCount;

  const shortDescription = product.shortDescription?.trim() ?? "";
  const overviewText =
    [product.detailsIntro?.trim(), product.description?.trim()].find(
      (text) => Boolean(text) && text !== shortDescription,
    ) ?? "";
  const features = product.features.filter((feature) => feature.label?.trim());
  const specs = product.specs.filter((spec) => spec.label?.trim() && spec.value?.trim());
  const hasOverview = Boolean(overviewText || features.length || specs.length || product.detailBanner);
  const reviewsIndex = hasOverview ? "02" : "01";
  const qaIndex = hasOverview ? "03" : "02";
  const shippingIndex = hasOverview ? "04" : "03";
  const shippingParagraphs = product.shippingReturns
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  const phoneHref = supportPhone ? `tel:${supportPhone.replace(/[^\d+]/g, "")}` : null;

  const loadReviews = async (nextPage: number) => {
    setLoadingPage(true);
    try {
      const response = await fetch(
        `/api/products/${product.slug}/reviews?page=${nextPage}&limit=${REVIEWS_PER_PAGE}`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error("Unable to load reviews");
      const payload = (await response.json()) as {
        items: Review[];
        total: number;
        page: number;
      };
      setReviews(payload.items);
      setReviewTotal(payload.total);
      setPage(payload.page);
    } catch {
      setFormMessage("We could not load more reviews. Please try again.");
    } finally {
      setLoadingPage(false);
    }
  };

  const submitReview = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (formState === "sending") return;

    setFormState("sending");
    setFormMessage("");

    try {
      const response = await fetch(`/api/products/${product.slug}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ author, rating, title, body }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; details?: Array<{ message: string }> }
        | null;

      if (!response.ok) {
        throw new Error(payload?.details?.[0]?.message ?? payload?.error ?? "Unable to submit review");
      }

      setAverage((current) => (current * reviewCount + rating) / (reviewCount + 1));
      setAddedCount((current) => current + 1);
      setAuthor("");
      setTitle("");
      setBody("");
      setRating(5);
      setFormState("sent");
      setFormMessage("Your review has been published.");
      await loadReviews(1);
    } catch (error) {
      setFormState("idle");
      setFormMessage(error instanceof Error ? error.message : "Unable to submit review");
    }
  };

  return (
    <div className="mt-10 space-y-12 lg:mt-12 lg:space-y-14">
      {hasOverview ? (
        <section id="overview" className="scroll-mt-[170px] lg:scroll-mt-[130px]">
          <SectionHeader index="01" title="Overview & specifications" meta={product.category.name} />

          <div className="mt-5 grid gap-7 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
            {overviewText || features.length ? (
              <div>
                {overviewText ? (
                  <p className="max-w-[62ch] text-[13px]! leading-[1.75]! text-muted">
                    {overviewText}
                  </p>
                ) : null}

                {features.length ? (
                  <div className={overviewText ? "mt-5" : ""}>
                    <h3 className="text-[10px]! font-semibold! uppercase tracking-[0.14em]! text-muted">
                      Highlights
                    </h3>
                    <ul className="mt-3 space-y-2.5">
                      {features.map((feature) => (
                        <li
                          key={feature.label}
                          className="flex items-start gap-2.5 text-[13px] leading-6 text-ink"
                        >
                          <span className="mt-[3px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success-pale text-success">
                            <Check className="h-2.5 w-2.5" strokeWidth={2.5} aria-hidden="true" />
                          </span>
                          {feature.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}

            {specs.length ? (
              <div className={overviewText || features.length ? "" : "lg:col-span-2"}>
                <h3 className="text-[10px]! font-semibold! uppercase tracking-[0.14em]! text-muted">
                  {overviewText || features.length ? "Specifications" : "Technical specifications"}
                </h3>
                <dl
                  className={`${
                    overviewText || features.length ? "mt-3" : "mt-4"
                  } grid gap-x-10 ${
                    overviewText || features.length ? "" : "sm:grid-cols-2"
                  }`}
                >
                  {specs.map((spec) => (
                    <div
                      key={`${spec.label}-${spec.value}`}
                      className="flex items-start justify-between gap-5 border-b border-line py-2.5 text-[12px]"
                    >
                      <dt className="text-muted">{spec.label}</dt>
                      <dd className="text-right font-medium text-ink">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </div>

          {product.detailBanner ? (
            <div className="relative mt-7 aspect-[481/313] w-full max-w-[520px] overflow-hidden rounded-[5px] border border-line bg-tile sm:ml-auto">
              <Image
                src={product.detailBanner.image}
                alt={`${product.category.name} solar detail`}
                fill
                sizes="(min-width: 640px) 520px, 100vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-[linear-gradient(100deg,rgba(0,0,0,0.02)_0%,rgba(0,0,0,0.08)_38%,rgba(0,0,0,0.4)_100%)]" />
              <div className="absolute inset-0">
                <ProductIcon
                  name={product.detailBanner.icon}
                  className="absolute left-[63.1%] top-[44.7%] h-[34px] w-[34px] -translate-x-1/2 -translate-y-1/2 text-white"
                  strokeWidth={1.35}
                />
                <div className="absolute left-[65.8%] top-[50.8%] w-[30%] -translate-x-1/2 text-center text-[10px] font-semibold leading-[1.3] tracking-[0.01em] text-white sm:w-[34%] sm:text-[12px] lg:w-auto lg:text-[20px] lg:font-bold lg:leading-[1.5]">
                  {product.detailBanner.lines.map((line) => (
                    <span key={line} className="block break-words lg:whitespace-nowrap">
                      {line}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      <section id="reviews" className="scroll-mt-[170px] lg:scroll-mt-[130px]">
        <SectionHeader
          index={reviewsIndex}
          title="Customer reviews"
          meta={`${reviewCount} ${reviewCount === 1 ? "review" : "reviews"}`}
        />

        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <div className="min-w-0">
            {reviewCount > 0 ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line pb-5">
                <span className="text-[30px] font-semibold leading-none tracking-[-0.02em] text-navy">
                  {average.toFixed(1)}
                </span>
                <div>
                  <span
                    role="img"
                    className="flex items-center gap-[2px] text-amber-ink"
                    aria-label={`Average rating ${average.toFixed(1)} out of 5`}
                  >
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star
                        key={index}
                        className="h-[14px] w-[14px]"
                        fill={index < Math.round(average) ? "currentColor" : "none"}
                        strokeWidth={index < Math.round(average) ? 0 : 1.5}
                        aria-hidden="true"
                      />
                    ))}
                  </span>
                  <p className="mt-1 text-[11px]! leading-4! text-muted">
                    Based on {reviewCount} {reviewCount === 1 ? "review" : "reviews"}
                  </p>
                </div>
              </div>
            ) : null}

            {reviews.length ? (
              <ul className="divide-y divide-line">
                {reviews.map((review) => (
                  <li key={review.id} className="py-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-[12px] font-semibold text-ink">{review.author}</span>
                        <span
                          role="img"
                          className="flex items-center gap-[1px] text-amber-ink"
                          aria-label={`${review.rating} out of 5 stars`}
                        >
                          {Array.from({ length: 5 }).map((_, index) => (
                            <Star
                              key={index}
                              className="h-[11px] w-[11px]"
                              fill={index < review.rating ? "currentColor" : "none"}
                              strokeWidth={index < review.rating ? 0 : 1.4}
                              aria-hidden="true"
                            />
                          ))}
                        </span>
                      </div>
                      <time className="text-[11px] text-muted" dateTime={review.createdAt}>
                        {new Date(review.createdAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </time>
                    </div>
                    <h3 className="mt-2 text-[14px]! font-semibold! leading-snug! text-navy">
                      {review.title}
                    </h3>
                    <p className="mt-1.5 text-[12px]! leading-6! text-muted">{review.body}</p>
                    {review.reply ? (
                      <div className="mt-3 border-l-2 border-line pl-3">
                        <p className="text-[10px]! font-semibold! uppercase tracking-[0.12em]! text-muted">
                          Store reply
                        </p>
                        <p className="mt-1 text-[12px]! leading-6! text-muted">{review.reply}</p>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="border-b border-line py-8">
                <p className="text-[13px]! font-semibold! text-ink">
                  {reviewCount > 0 ? "No written reviews yet" : "No reviews yet"}
                </p>
                <p className="mt-1 max-w-[46ch] text-[12px]! leading-6! text-muted">
                  Be the first to share your experience. Your review helps the next buyer choose
                  with confidence.
                </p>
              </div>
            )}

            {reviewTotal > REVIEWS_PER_PAGE ? (
              <div className="mt-5 flex items-center gap-3 text-[11px]">
                <button
                  type="button"
                  onClick={() => void loadReviews(page - 1)}
                  disabled={page <= 1 || loadingPage}
                  className="h-9 rounded-[4px] border border-line px-4 text-[11px] font-semibold text-navy transition-colors duration-150 hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-muted">
                  Page {page} of {Math.max(1, Math.ceil(reviewTotal / REVIEWS_PER_PAGE))}
                </span>
                <button
                  type="button"
                  onClick={() => void loadReviews(page + 1)}
                  disabled={page >= Math.ceil(reviewTotal / REVIEWS_PER_PAGE) || loadingPage}
                  className="h-9 rounded-[4px] border border-line px-4 text-[11px] font-semibold text-navy transition-colors duration-150 hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            ) : null}
          </div>

          <div className="border border-line bg-[#f8fafc] p-5">
            <h3 className="text-[14px]! font-semibold! leading-snug! text-navy">Write a review</h3>
            <p className="mt-1 text-[11px]! leading-5! text-muted">
              Share what worked for you. Your review helps other shoppers decide.
            </p>

            <form onSubmit={submitReview} className="mt-4">
              <div className="grid gap-3.5">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <label className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Name
                    <input
                      value={author}
                      onChange={(event) => setAuthor(event.target.value)}
                      required
                      minLength={2}
                      maxLength={80}
                      className="mt-1.5 h-10 w-full rounded-[4px] border border-line bg-white px-3 text-[12px] font-normal normal-case tracking-normal text-ink outline-none transition-colors duration-150 focus:border-navy"
                    />
                  </label>
                  <label className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Rating
                    <select
                      value={rating}
                      onChange={(event) => setRating(Number(event.target.value))}
                      className="mt-1.5 h-10 w-full rounded-[4px] border border-line bg-white px-3 text-[12px] font-normal normal-case tracking-normal text-ink outline-none transition-colors duration-150 focus:border-navy"
                    >
                      {[5, 4, 3, 2, 1].map((value) => (
                        <option key={value} value={value}>
                          {value} {value === 1 ? "star" : "stars"}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                  Title
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    required
                    minLength={3}
                    maxLength={120}
                    className="mt-1.5 h-10 w-full rounded-[4px] border border-line bg-white px-3 text-[12px] font-normal normal-case tracking-normal text-ink outline-none transition-colors duration-150 focus:border-navy"
                  />
                </label>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                  Review
                  <textarea
                    value={body}
                    onChange={(event) => setBody(event.target.value)}
                    required
                    minLength={10}
                    maxLength={2000}
                    rows={4}
                    className="mt-1.5 w-full rounded-[4px] border border-line bg-white px-3 py-2 text-[12px] font-normal normal-case tracking-normal text-ink outline-none transition-colors duration-150 focus:border-navy"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={formState === "sending"}
                className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-[4px] bg-navy px-5 text-[11px] font-semibold uppercase tracking-[0.1em] text-white transition-colors duration-150 hover:bg-navy-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-50"
              >
                {formState === "sending" ? "Submitting" : "Submit Review"}
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
              </button>
              {formMessage ? (
                <p
                  aria-live="polite"
                  className={`mt-2.5 text-[11px]! leading-5! ${
                    formState === "sent" ? "text-success" : "text-danger"
                  }`}
                >
                  {formMessage}
                </p>
              ) : null}
            </form>
          </div>
        </div>
      </section>

      <section id="qa" className="scroll-mt-[170px] lg:scroll-mt-[130px]">
        <SectionHeader index={qaIndex} title="Questions & answers" meta="Product Q&A" />
        <div className="mt-6">
          <ProductQA
            productId={product.id}
            customerId={customerId ?? null}
            customerName={customerName ?? null}
            autoPublish={autoPublish}
          />
        </div>
      </section>

      <section id="shipping" className="scroll-mt-[170px] lg:scroll-mt-[130px]">
        <SectionHeader index={shippingIndex} title="Shipping & returns" meta="Delivery & support" />

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <div className="space-y-4">
            {shippingNote ? (
              <p className="max-w-[72ch] border-l-2 border-[#D97706] bg-warning-pale/60 px-4 py-3 text-[12px]! leading-6! text-ink">
                {shippingNote}
              </p>
            ) : null}
            {shippingParagraphs.length ? (
              shippingParagraphs.map((paragraph) => (
                <p
                  key={paragraph.slice(0, 42)}
                  className="max-w-[72ch] text-[13px]! leading-[1.75]! text-muted"
                >
                  {paragraph}
                </p>
              ))
            ) : (
              <p className="max-w-[72ch] text-[13px]! leading-[1.75]! text-muted">
                Contact our team for delivery and returns information for this item.
              </p>
            )}
          </div>

          <div className="border border-line bg-[#f8fafc] p-5">
            <h3 className="text-[11px]! font-semibold! uppercase tracking-[0.1em]! text-navy">
              Need help before you order?
            </h3>
            <p className="mt-2 text-[11px]! leading-5! text-muted">
              Our team can confirm delivery timelines, returns and bulk pricing for this item.
            </p>
            {supportPhone || supportEmail ? (
              <dl className="mt-4 space-y-3 border-t border-line pt-4">
                {supportPhone && phoneHref ? (
                  <div>
                    <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                      Phone
                    </dt>
                    <dd className="mt-0.5 text-[12px] font-medium text-ink">
                      <a
                        href={phoneHref}
                        className="underline decoration-line underline-offset-4 transition-colors hover:text-brand"
                      >
                        {supportPhone}
                      </a>
                    </dd>
                  </div>
                ) : null}
                {supportEmail ? (
                  <div>
                    <dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                      Email
                    </dt>
                    <dd className="mt-0.5 break-all text-[12px] font-medium text-ink">
                      <a
                        href={`mailto:${supportEmail}`}
                        className="underline decoration-line underline-offset-4 transition-colors hover:text-brand"
                      >
                        {supportEmail}
                      </a>
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}

function SectionHeader({
  index,
  title,
  meta,
}: {
  index: string;
  title: string;
  meta?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b border-line pb-3">
      <div className="flex items-baseline gap-2.5">
        <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-amber-ink">
          {index}
        </span>
        <h2 className="text-[19px]! font-semibold! leading-tight! tracking-[-0.01em]! text-navy sm:text-[21px]!">
          {title}
        </h2>
      </div>
      {meta ? (
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
          {meta}
        </span>
      ) : null}
    </div>
  );
}
