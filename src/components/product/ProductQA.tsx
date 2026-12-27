"use client";

import { useCallback, useState, useEffect, FormEvent } from "react";
import Link from "next/link";
import {
  DispatchGlyph,
  EpochGlyph,
  OrbitSpinnerGlyph,
  ProfileGlyph,
  QueryMarkGlyph,
  SealEmblemGlyph,
} from "@/components/product/ProductGlyphs";
import type { ProductQuestion } from "@/types";

interface ProductQAProps {
  productId: string;
  customerId?: string | null;
  customerName?: string | null;
  autoPublish: boolean;
}

export function ProductQA({ productId, customerId, customerName, autoPublish }: ProductQAProps) {
  const [questions, setQuestions] = useState<ProductQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [newQuestion, setNewQuestion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 10;

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/products/qa?productId=${productId}&page=${page}&limit=${limit}&status=published`,
      );
      const data = await response.json();
      if (data.ok) {
        setQuestions(data.questions);
        setTotal(data.total);
      }
    } catch {
      setError("Failed to load questions");
    } finally {
      setLoading(false);
    }
  }, [productId, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchQuestions();
  }, [fetchQuestions]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newQuestion.trim() || newQuestion.trim().length < 10) {
      setError("Question must be at least 10 characters");
      return;
    }
    if (!customerId) {
      setError("Please log in to ask a question");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/products/qa?productId=${productId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: newQuestion.trim(), customerId }),
      });
      const data = await response.json();
      if (data.ok) {
        setNewQuestion("");
        if (autoPublish) {
          setQuestions((prev) => [data.question, ...prev]);
          setTotal((prev) => prev + 1);
        }
      } else {
        setError(data.error ?? "Failed to submit question");
      }
    } catch {
      setError("Network error");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]" aria-hidden="true">
        <div className="space-y-4">
          <div className="h-4 w-1/3 animate-pulse rounded bg-tile" />
          <div className="h-5 w-full animate-pulse rounded bg-tile" />
          <div className="h-5 w-2/3 animate-pulse rounded bg-tile" />
        </div>
        <div className="h-44 animate-pulse border border-line bg-[#f8fafc]" />
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      <div className="min-w-0">
        {questions.length === 0 ? (
          <div className="border-b border-line py-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-[6px] border border-line bg-[#f7f9fb] text-muted">
              <QueryMarkGlyph className="h-6 w-6" strokeWidth={1.65} />
            </span>
            <p className="mt-4 text-[16px]! font-semibold! text-ink">No questions yet</p>
            <p className="mt-2 max-w-[50ch] text-[15px]! leading-7! text-muted">
              Be the first to ask about this product. Logged-in shoppers can post a question here.
            </p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-line">
              {questions.map((q) => (
                <li key={q.id} className="py-6 first:pt-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-muted">
                    {q.hasCustomer || q.customerId ? (
                      <span className="inline-flex items-center gap-1.5">
                        <ProfileGlyph className="h-[15px] w-[15px]" strokeWidth={1.6} />
                        {customerName || "Customer"}
                      </span>
                    ) : (
                      <span>Anonymous</span>
                    )}
                    <span aria-hidden="true">•</span>
                    <span className="inline-flex items-center gap-1.5">
                      <EpochGlyph className="h-[15px] w-[15px]" strokeWidth={1.6} />
                      <time dateTime={q.askedAt}>
                        {new Date(q.askedAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </time>
                    </span>
                    {q.status === "pending" ? (
                      <span className="rounded-[3px] border border-warning/25 bg-warning-pale px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-warning">
                        Pending
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2.5 text-[16px]! leading-7! text-ink">{q.question}</p>
                  {q.answer ? (
                    <div className="mt-4 border-l-2 border-success bg-success-pale/60 px-4 py-4 sm:px-5">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]! font-semibold! uppercase tracking-[0.1em]! text-success">
                        <SealEmblemGlyph className="h-[16px] w-[16px]" strokeWidth={1.7} />
                        Answer from our team
                        {q.answeredAt ? (
                          <span className="font-normal normal-case tracking-normal text-muted">
                            <time dateTime={q.answeredAt}>
                              {new Date(q.answeredAt).toLocaleDateString("en-GB", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}
                            </time>
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-2 text-[15px]! leading-7! text-ink">{q.answer}</p>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
            {total > page * limit ? (
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  className="h-11 rounded-[5px] border border-line px-5 text-[14px] font-semibold text-navy transition-colors hover:border-ink"
                >
                  Load more questions
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>

      <div className="border border-line bg-[#f8fafc] p-6">
        {customerId ? (
          <form onSubmit={handleSubmit}>
            <h3 className="text-[18px]! font-semibold! leading-snug! text-navy">Ask a question</h3>
            <p className="mt-2 text-[14px]! leading-6! text-muted">
              Ask about fit, compatibility or availability. Our team answers directly.
            </p>
            <label className="mt-5 block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
              Your question
              <textarea
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                rows={4}
                placeholder="What would you like to know about this product?"
                className="mt-2 w-full resize-none rounded-[5px] border border-line bg-white px-3.5 py-3 text-[15px] font-normal normal-case tracking-normal leading-6 text-ink outline-none placeholder:text-muted focus:border-navy"
                disabled={submitting}
              />
            </label>
            {error ? (
              <p role="alert" className="mt-2.5 text-[13px]! leading-5! text-danger">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={submitting || !newQuestion.trim() || newQuestion.trim().length < 10}
              className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-[5px] bg-navy px-4 text-[14px] font-semibold uppercase tracking-[0.08em] text-white transition-colors hover:bg-navy-deep disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <OrbitSpinnerGlyph className="h-[18px] w-[18px] animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <DispatchGlyph className="h-[18px] w-[18px]" strokeWidth={1.7} />
                  Submit question
                </>
              )}
            </button>
          </form>
        ) : (
          <div>
            <h3 className="text-[18px]! font-semibold! leading-snug! text-navy">Ask a question</h3>
            <p className="mt-2.5 text-[15px]! leading-7! text-muted">
              Log in to ask about fit, compatibility or availability for this product.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-[5px] border border-line bg-white px-5 text-[14px] font-semibold uppercase tracking-[0.08em] text-navy transition-colors hover:border-ink"
            >
              Log in to ask
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
