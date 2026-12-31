"use client";

import { useState, useTransition, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2, Mail, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { forgotPasswordAction } from "@/app/(auth)/actions/forgot-password-actions";
import type { ActionResult } from "@/lib/admin/action-result";

const baseInput =
  "w-full h-11 rounded-[12px] border bg-white pl-10 pr-10 text-[14px] text-ink outline-none transition-all duration-150 placeholder:text-gray-400 focus:ring-1";
const labelClass = "mb-2 block text-[14px] font-bold text-ink";
const errorClass = "mt-1 flex items-center gap-1 text-[12px] text-danger";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fieldClass(state: "idle" | "valid" | "invalid") {
  if (state === "valid") return `${baseInput} border-success/60 focus:border-success focus:ring-success/30`;
  if (state === "invalid") return `${baseInput} border-danger/60 focus:border-danger focus:ring-danger/25`;
  return `${baseInput} border-gray-300 focus:border-brand focus:ring-brand`;
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [result, setResult] = useState<ActionResult<null> | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  const emailValid = EMAIL_RE.test(email.trim());
  const emailState = !email ? "idle" : emailValid ? "valid" : touched ? "invalid" : "idle";
  const showError = touched && !emailValid;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!emailValid || pending) return;
    setResult(null);
    startTransition(async () => {
      const response = await forgotPasswordAction({ email });
      setResult(response);
      if (response.ok) setSent(true);
    });
  };

  if (sent) {
    return (
      <div className="space-y-4">
        <div className="rounded-[8px] border border-success/20 bg-success-pale px-4 py-3 text-[13px] text-success">
          If that email belongs to an account, a reset link has been sent. The link expires in one hour.
        </div>
        <Link href="/login" className="text-[13px] font-medium text-brand hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {result && !result.ok && result.error && (
        <div className="rounded-[8px] border border-danger/20 bg-danger-pale px-4 py-3 text-[13px] text-danger" role="alert">
          {result.error}
        </div>
      )}

      <div>
        <label className={labelClass} htmlFor="email">Email</label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" strokeWidth={1.8} />
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onBlur={() => setTouched(true)}
            onChange={(event) => {
              setEmail(event.target.value);
              if (result) setResult(null);
            }}
            aria-invalid={showError}
            aria-describedby={showError ? "forgot-email-feedback" : undefined}
            className={fieldClass(showError ? "invalid" : emailState)}
            placeholder="Enter your email"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center">
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
            ) : emailValid ? (
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            ) : showError ? (
              <AlertCircle className="h-4 w-4 text-danger" aria-hidden="true" />
            ) : null}
          </span>
        </div>
        {showError ? (
          <div id="forgot-email-feedback" className={errorClass}>
            Enter a valid email address, for example name@example.com.
          </div>
        ) : result && !result.ok && result.fieldErrors?.email ? (
          <div className={errorClass}>{result.fieldErrors.email}</div>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={pending || !emailValid}
        className="inline-flex w-full h-11 items-center justify-center gap-2 rounded-[12px] bg-ink text-[14px] font-semibold text-white transition-all duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
        {pending ? "Sending…" : "Send reset link"}
      </button>

      <Link href="/login" className="block text-center text-[13px] font-medium text-brand hover:underline">
        <ArrowLeft className="inline h-4 w-4 mr-1" />
        Back to sign in
      </Link>
    </form>
  );
}
