"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Mail, Lock, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { loginAction } from "@/app/(auth)/actions/auth-actions";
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

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [result, setResult] = useState<ActionResult<null> | null>(null);
  const [pending, startTransition] = useTransition();

  const emailValid = EMAIL_RE.test(email.trim());
  const passwordValid = password.length >= 1;
  const formValid = emailValid && passwordValid;
  const emailState = !emailTouched && !email ? "idle" : emailValid ? "valid" : "invalid";
  const passwordState = !passwordTouched && !password ? "idle" : passwordValid ? "valid" : "invalid";

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setEmailTouched(true);
    setPasswordTouched(true);
    if (!formValid || pending) return;
    setResult(null);
    startTransition(async () => {
      const response = await loginAction({ email, password });
      setResult(response);
      if (response.ok) {
        router.replace("/account");
        router.refresh();
      }
    });
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {result && !result.ok && (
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
            autoComplete="username"
            required
            value={email}
            onBlur={() => setEmailTouched(true)}
            onChange={(event) => {
              setEmail(event.target.value);
              if (result) setResult(null);
            }}
            aria-invalid={emailState === "invalid"}
            aria-describedby={emailState === "invalid" ? "email-feedback" : undefined}
            className={fieldClass(emailState)}
            placeholder="Enter your email"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center">
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
            ) : emailState === "valid" ? (
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            ) : emailState === "invalid" ? (
              <AlertCircle className="h-4 w-4 text-danger" aria-hidden="true" />
            ) : null}
          </span>
        </div>
        {emailState === "invalid" ? (
          <div id="email-feedback" className={errorClass}>
            Enter a valid email address, for example name@example.com.
          </div>
        ) : !result?.ok && result?.fieldErrors?.email ? (
          <div className={errorClass}>{result.fieldErrors.email}</div>
        ) : null}
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label className={labelClass} htmlFor="password">Password</label>
          <Link href="/forgot-password" className="text-[13px] font-medium text-brand hover:underline">
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" strokeWidth={1.8} />
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onBlur={() => setPasswordTouched(true)}
            onChange={(event) => {
              setPassword(event.target.value);
              if (result) setResult(null);
            }}
            aria-invalid={passwordState === "invalid"}
            aria-describedby={passwordState === "invalid" ? "password-feedback" : undefined}
            className={fieldClass(passwordState)}
            placeholder="Enter your password"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-5 w-5" strokeWidth={1.8} /> : <Eye className="h-5 w-5" strokeWidth={1.8} />}
          </button>
        </div>
        {passwordState === "invalid" ? (
          <div id="password-feedback" className={errorClass}>
            Enter your password to continue.
          </div>
        ) : !result?.ok && result?.fieldErrors?.password ? (
          <div className={errorClass}>{result.fieldErrors.password}</div>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={pending || !formValid}
        className="inline-flex w-full h-11 items-center justify-center gap-2 rounded-[12px] bg-ink text-[14px] font-semibold text-white transition-all duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
        {pending ? "Signing in…" : "Sign in"}
      </button>

      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" className="h-4 w-4 rounded border-gray-300 text-brand focus:ring-brand" />
          <span className="text-[13px] text-gray-500">Remember me</span>
        </label>
      </div>
    </form>
  );
}
