"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";

type NewsletterCopy = {
  placeholder: string;
  button: string;
  success: string;
  error: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function NewsletterForm({
  copy,
  variant = "default",
}: {
  copy: NewsletterCopy;
  variant?: "default" | "footer";
}) {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const emailValid = EMAIL_RE.test(email.trim());
  const showInvalid = touched && email.length > 0 && !emailValid;
  const footer = variant === "footer";

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!emailValid || status === "loading") return;
    setStatus("loading");
    setMessage("");

    try {
      const response = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as { message?: string; error?: string };

      if (!response.ok) {
        setStatus("error");
        setMessage(data.error ?? copy.error);
        return;
      }

      setStatus("success");
      setMessage(data.message ?? copy.success);
      setEmail("");
      setTouched(false);
    } catch {
      setStatus("error");
      setMessage(copy.error);
    }
  };

  const fieldState = status === "loading" ? "loading" : showInvalid ? "invalid" : emailValid ? "valid" : "idle";

  return (
    <div className={footer ? "" : undefined}>
      <form
        onSubmit={onSubmit}
        noValidate
        className={
          footer
            ? "flex flex-col gap-2 sm:flex-row"
            : "mt-6 flex w-full max-w-[510px] items-center gap-2 rounded-full bg-brand-pale p-1.5"
        }
      >
        <div className="relative min-w-0 flex-1">
          <input
            type="email"
            required
            value={email}
            onBlur={() => setTouched(true)}
            onChange={(event) => {
              setEmail(event.target.value);
              if (status === "error" || status === "success") {
                setStatus("idle");
                setMessage("");
              }
            }}
            placeholder={copy.placeholder}
            aria-label={copy.placeholder}
            aria-invalid={showInvalid}
            className={
              footer
                ? `h-10 w-full min-w-0 rounded-xl border bg-[var(--footer-card)] pl-3 pr-9 text-[13px] text-[var(--footer-text)] outline-none transition-colors placeholder:text-[var(--footer-muted)] focus:border-transparent focus:ring-2 focus:ring-[var(--footer-primary)] ${
                    showInvalid
                      ? "border-danger/70"
                      : fieldState === "valid"
                        ? "border-success/60"
                        : "border-[var(--footer-border)]"
                  }`
                : `h-11 w-full min-w-0 rounded-full bg-transparent pl-5 pr-9 text-[13px] text-navy outline-none placeholder:text-navy/50 ${
                    showInvalid ? "text-danger" : ""
                  }`
            }
          />
          <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center">
            {status === "loading" ? (
              <Loader2
                className={`h-4 w-4 animate-spin ${footer ? "text-[var(--footer-text)]" : "text-navy"}`}
                aria-hidden="true"
              />
            ) : showInvalid ? (
              <AlertCircle className="h-4 w-4 text-danger" aria-hidden="true" />
            ) : emailValid ? (
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            ) : null}
          </span>
        </div>
        <button
          type="submit"
          disabled={status === "loading" || !emailValid}
          className={
            footer
              ? "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--footer-primary)] px-4 text-[13px] font-medium text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 btn-press"
              : "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 text-[10px] font-semibold uppercase tracking-[0.14em] text-navy shadow-[0_4px_16px_rgba(17,17,17,0.08)] transition-colors hover:bg-navy hover:text-white disabled:cursor-not-allowed disabled:opacity-60 btn-press"
          }
        >
          {status === "loading" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
          {status === "loading" ? "Sending…" : copy.button}
        </button>
      </form>
      <p
        aria-live="polite"
        className={
          footer
            ? `mt-2 min-h-4 text-[11px] ${
                status === "error" || showInvalid ? "text-[#ff6b1a]" : "text-[var(--footer-muted)]"
              }`
            : `mt-3 min-h-5 text-[12px] ${
                status === "error" || showInvalid ? "text-danger" : "text-navy/75"
              }`
        }
      >
        {showInvalid ? "Enter a valid email address." : message}
      </p>
    </div>
  );
}
