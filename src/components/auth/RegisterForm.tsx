"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Mail, Lock, Phone, User, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { registerAction } from "@/app/(auth)/actions/auth-actions";
import type { ActionResult } from "@/lib/admin/action-result";

const baseInput =
  "w-full h-11 rounded-[12px] border bg-white pl-10 pr-10 text-[14px] text-ink outline-none transition-all duration-150 placeholder:text-gray-400 focus:ring-1";
const labelClass = "mb-2 block text-[14px] font-bold text-ink";
const errorClass = "mt-1 flex items-center gap-1 text-[12px] text-danger";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldState = "idle" | "valid" | "invalid";

function fieldClass(state: FieldState) {
  if (state === "valid") return `${baseInput} border-success/60 focus:border-success focus:ring-success/30`;
  if (state === "invalid") return `${baseInput} border-danger/60 focus:border-danger focus:ring-danger/25`;
  return `${baseInput} border-gray-300 focus:border-brand focus:ring-brand`;
}

function FieldStatus({ state, pending }: { state: FieldState; pending?: boolean }) {
  return (
    <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center">
      {pending ? (
        <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
      ) : state === "valid" ? (
        <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
      ) : state === "invalid" ? (
        <AlertCircle className="h-4 w-4 text-danger" aria-hidden="true" />
      ) : null}
    </span>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [result, setResult] = useState<ActionResult<null> | null>(null);
  const [pending, startTransition] = useTransition();

  const nameValid = name.trim().length >= 2;
  const emailValid = EMAIL_RE.test(email.trim());
  const phoneValid = phone.trim().length >= 8;
  const passwordValid = password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
  const confirmValid = confirmPassword.length > 0 && confirmPassword === password;
  const formValid = nameValid && emailValid && phoneValid && passwordValid && confirmValid && acceptTerms;

  const state = (key: string, valid: boolean): FieldState => {
    if (!touched[key]) return "idle";
    return valid ? "valid" : "invalid";
  };

  const touch = (key: string) => setTouched((current) => ({ ...current, [key]: true }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched({ name: true, email: true, phone: true, password: true, confirmPassword: true, acceptTerms: true });
    if (!formValid || pending) return;
    setResult(null);

    startTransition(async () => {
      const response = await registerAction({ name, email, phone, password, confirmPassword, acceptTerms });
      setResult(response);
      if (response.ok) {
        router.replace("/account");
        router.refresh();
      }
    });
  };

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {result && !result.ok && result.error && (
        <div className="rounded-[8px] border border-danger/20 bg-danger-pale px-4 py-3 text-[13px] text-danger" role="alert">
          {result.error}
        </div>
      )}

      <div>
        <label className={labelClass} htmlFor="name">Full Name</label>
        <div className="relative">
          <User className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" strokeWidth={1.8} />
          <input
            id="name"
            type="text"
            autoComplete="name"
            required
            value={name}
            onBlur={() => touch("name")}
            onChange={(event) => {
              setName(event.target.value);
              if (result) setResult(null);
            }}
            aria-invalid={state("name", nameValid) === "invalid"}
            className={fieldClass(state("name", nameValid))}
            placeholder="Enter your full name"
          />
          <FieldStatus state={state("name", nameValid)} />
        </div>
        {touched.name && !nameValid ? (
          <div className={errorClass}>Name must be at least 2 characters.</div>
        ) : (
          result && !result.ok && result.fieldErrors?.name && <div className={errorClass}>{result.fieldErrors.name}</div>
        )}
      </div>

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
            onBlur={() => touch("email")}
            onChange={(event) => {
              setEmail(event.target.value);
              if (result) setResult(null);
            }}
            aria-invalid={state("email", emailValid) === "invalid"}
            className={fieldClass(state("email", emailValid))}
            placeholder="Enter your email"
          />
          <FieldStatus state={state("email", emailValid)} />
        </div>
        {touched.email && !emailValid ? (
          <div className={errorClass}>Enter a valid email address, for example name@example.com.</div>
        ) : (
          result && !result.ok && result.fieldErrors?.email && <div className={errorClass}>{result.fieldErrors.email}</div>
        )}
      </div>

      <div>
        <label className={labelClass} htmlFor="phone">Phone Number</label>
        <div className="relative">
          <Phone className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" strokeWidth={1.8} />
          <input
            id="phone"
            type="tel"
            autoComplete="tel"
            required
            value={phone}
            onBlur={() => touch("phone")}
            onChange={(event) => {
              setPhone(event.target.value);
              if (result) setResult(null);
            }}
            aria-invalid={state("phone", phoneValid) === "invalid"}
            className={fieldClass(state("phone", phoneValid))}
            placeholder="Enter your phone number"
          />
          <FieldStatus state={state("phone", phoneValid)} />
        </div>
        {touched.phone && !phoneValid ? (
          <div className={errorClass}>Enter a valid phone number.</div>
        ) : (
          result && !result.ok && result.fieldErrors?.phone && <div className={errorClass}>{result.fieldErrors.phone}</div>
        )}
      </div>

      <div>
        <label className={labelClass} htmlFor="password">Password</label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" strokeWidth={1.8} />
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onBlur={() => touch("password")}
            onChange={(event) => {
              setPassword(event.target.value);
              if (result) setResult(null);
            }}
            aria-invalid={state("password", passwordValid) === "invalid"}
            className={`${fieldClass(state("password", passwordValid))} pr-16`}
            placeholder="Create a password"
          />
          <span className="absolute right-10 top-1/2 flex -translate-y-1/2 items-center">
            {state("password", passwordValid) === "valid" ? (
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            ) : state("password", passwordValid) === "invalid" ? (
              <AlertCircle className="h-4 w-4 text-danger" aria-hidden="true" />
            ) : null}
          </span>
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-5 w-5" strokeWidth={1.8} /> : <Eye className="h-5 w-5" strokeWidth={1.8} />}
          </button>
        </div>
        {touched.password && !passwordValid ? (
          <div className={errorClass}>Use at least 8 characters with letters and numbers.</div>
        ) : result && !result.ok && result.fieldErrors?.password ? (
          <div className={errorClass}>{result.fieldErrors.password}</div>
        ) : (
          <div className="mt-1.5 text-[11px] text-gray-500">At least 8 characters with letters and numbers</div>
        )}
      </div>

      <div>
        <label className={labelClass} htmlFor="confirmPassword">Confirm Password</label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" strokeWidth={1.8} />
          <input
            id="confirmPassword"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onBlur={() => touch("confirmPassword")}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              if (result) setResult(null);
            }}
            aria-invalid={state("confirmPassword", confirmValid) === "invalid"}
            className={`${fieldClass(state("confirmPassword", confirmValid))} pr-16`}
            placeholder="Confirm your password"
          />
          <span className="absolute right-10 top-1/2 flex -translate-y-1/2 items-center">
            {state("confirmPassword", confirmValid) === "valid" ? (
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            ) : state("confirmPassword", confirmValid) === "invalid" ? (
              <AlertCircle className="h-4 w-4 text-danger" aria-hidden="true" />
            ) : null}
          </span>
          <button
            type="button"
            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
            aria-label={showConfirmPassword ? "Hide password" : "Show password"}
          >
            {showConfirmPassword ? <EyeOff className="h-5 w-5" strokeWidth={1.8} /> : <Eye className="h-5 w-5" strokeWidth={1.8} />}
          </button>
        </div>
        {touched.confirmPassword && !confirmValid ? (
          <div className={errorClass}>Passwords do not match.</div>
        ) : (
          result && !result.ok && result.fieldErrors?.confirmPassword && (
            <div className={errorClass}>{result.fieldErrors.confirmPassword}</div>
          )
        )}
      </div>

      <div className="flex items-start gap-2">
        <input
          type="checkbox"
          id="terms"
          required
          checked={acceptTerms}
          onBlur={() => touch("acceptTerms")}
          onChange={(event) => {
            setAcceptTerms(event.target.checked);
            touch("acceptTerms");
          }}
          aria-invalid={touched.acceptTerms && !acceptTerms}
          className="mt-1 h-4 w-4 rounded border-gray-300 text-brand focus:ring-brand"
        />
        <label htmlFor="terms" className="text-[12px] text-gray-500">
          I agree to the <Link href="/terms-and-conditions" className="text-brand hover:underline">Terms &amp; Conditions</Link> and <Link href="/privacy-policy" className="text-brand hover:underline">Privacy Policy</Link>
        </label>
      </div>
      {touched.acceptTerms && !acceptTerms && (
        <div className={errorClass}>Please accept the Terms &amp; Conditions and Privacy Policy.</div>
      )}
      {result && !result.ok && result.fieldErrors?.acceptTerms && (
        <div className={errorClass}>{result.fieldErrors.acceptTerms}</div>
      )}

      <button
        type="submit"
        disabled={pending || !formValid}
        className="inline-flex w-full h-11 items-center justify-center gap-2 rounded-[12px] bg-ink text-[14px] font-semibold text-white transition-all duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
        {pending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
