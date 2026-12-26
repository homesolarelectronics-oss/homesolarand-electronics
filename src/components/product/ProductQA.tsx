"use client";

import { useCallback, useState, useEffect, FormEvent } from "react";
import Link from "next/link";
import { MessageSquare, Send, CheckCircle, Clock, User, Loader2 } from "lucide-react";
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
      const response = await fetch(`/api/products/qa?productId=${productId}&page=${page}&limit=${limit}&status=published`);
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
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]" aria-hidden="true">
        <div className="space-y-3">
          <div className="h-3.5 w-1/3 animate-pulse rounded bg-tile" />
          <div className="h-4 w-full animate-pulse rounded bg-tile" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-tile" />
        </div>
        <div className="h-40 animate-pulse border border-line bg-[#f8fafc]" />
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <div className="min-w-0">
        {questions.length === 0 ? (
          <div className="border-b border-line py-8">
            <span className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-line bg-[#f7f9fb] text-muted">
              <MessageSquare className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </span>
            <p className="mt-3 text-[13px]! font-semibold! text-ink">No questions yet</p>
            <p className="mt-1 max-w-[46ch] text-[12px]! leading-6! text-muted">
              Be the first to ask about this product. Logged-in shoppers can post a question here.
            </p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-line">
              {questions.map((q) => (
                <li key={q.id} className="py-5 first:pt-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                    {q.hasCustomer || q.customerId ? (
                      <span className="inline-flex items-center gap-1.5">
                        <User className="h-3 w-3" aria-hidden="true" />
                        {customerName || "Customer"}
                      </span>
                    ) : (
                      <span>Anonymous</span>
                    )}
                    <span aria-hidden="true">•</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      <time dateTime={q.askedAt}>
                        {new Date(q.askedAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </time>
                    </span>
                    {q.status === "pending" ? (
                      <span className="rounded-[3px] border border-warning/25 bg-warning-pale px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-warning">
                        Pending
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-[13px]! leading-6! text-ink">{q.question}</p>
                  {q.answer ? (
                    <div className="mt-3 border-l-2 border-success bg-success-pale/60 px-4 py-3">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px]! font-semibold! uppercase tracking-[0.1em]! text-success">
                        <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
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
                      <p className="mt-1.5 text-[12px]! leading-6! text-ink">{q.answer}</p>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
            {total > page * limit ? (
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  className="h-9 rounded-[4px] border border-line px-4 text-[11px] font-semibold text-navy transition-colors hover:border-ink"
                >
                  Load more questions
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>

      <div className="border border-line bg-[#f8fafc] p-5">
        {customerId ? (
          <form onSubmit={handleSubmit}>
            <h3 className="text-[14px]! font-semibold! leading-snug! text-navy">Ask a question</h3>
            <p className="mt-1 text-[11px]! leading-5! text-muted">
              Ask about fit, compatibility or availability. Our team answers directly.
            </p>
            <label className="mt-4 block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              Your question
              <textarea
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                rows={4}
                placeholder="What would you like to know about this product?"
                className="mt-1.5 w-full resize-none rounded-[4px] border border-line bg-white px-3 py-2 text-[12px] font-normal normal-case tracking-normal text-ink outline-none placeholder:text-muted focus:border-navy"
                disabled={submitting}
              />
            </label>
            {error ? (
              <p role="alert" className="mt-2 text-[11px]! leading-5! text-danger">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={submitting || !newQuestion.trim() || newQuestion.trim().length < 10}
              className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-[4px] bg-navy px-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-white transition-colors hover:bg-navy-deep disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Submit question
                </>
              )}
            </button>
          </form>
        ) : (
          <div>
            <h3 className="text-[14px]! font-semibold! leading-snug! text-navy">Ask a question</h3>
            <p className="mt-2 text-[12px]! leading-6! text-muted">
              Log in to ask about fit, compatibility or availability for this product.
            </p>
            <Link
              href="/login"
              className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-[4px] border border-line bg-white px-4 text-[11px] font-semibold uppercase tracking-[0.1em] text-navy transition-colors hover:border-ink"
            >
              Log in to ask
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
