"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Lock, Eye, EyeOff } from "lucide-react";
import { resetPasswordAction } from "@/app/(auth)/actions/forgot-password-actions";
import type { ActionResult } from "@/lib/admin/action-result";

const baseInput =
  "w-full h-11 rounded-[12px] border bg-white pl-10 pr-16 text-[14px] text-ink outline-none transition-all duration-150 placeholder:text-gray-400 focus:ring-1";
const labelClass = "mb-2 block text-[14px] font-bold text-ink";
const errorClass = "mt-1 flex items-center gap-1 text-[12px] text-danger";

function fieldClass(state: "idle" | "valid" | "invalid") {
  if (state === "valid") return `${baseInput} border-success/60 focus:border-success focus:ring-success/30`;
  if (state === "invalid") return `${baseInput} border-danger/60 focus:border-danger focus:ring-danger/25`;
  return `${baseInput} border-gray-300 focus:border-brand focus:ring-brand`;
}

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [result, setResult] = useState<ActionResult<null> | null>(null);
  const [pending, startTransition] = useTransition();

  const passwordValid = password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
  const confirmValid = confirm.length > 0 && confirm === password;
  const formValid = passwordValid && confirmValid;
  const passwordShowError = passwordTouched && !passwordValid;
  const confirmShowError = confirmTouched && !confirmValid;
  const passwordState = passwordValid ? "valid" : passwordShowError ? "invalid" : "idle";
  const confirmState = confirmValid ? "valid" : confirmShowError ? "invalid" : "idle";

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordTouched(true);
    setConfirmTouched(true);
    if (!token) {
      setResult({ ok: false, error: "This reset link is incomplete. Request a new one." });
      return;
    }
    if (!formValid || pending) return;
    setResult(null);
    startTransition(async () => {
      const response = await resetPasswordAction({ token, password });
      setResult(response);
      if (response.ok) {
        router.replace("/login");
      }
    });
  };

  if (!token) {
    return (
      <div className="rounded-[8px] border border-danger/20 bg-danger-pale px-4 py-3 text-[13px] text-danger">
        This reset link is incomplete. Request a new one.
      </div>
    );
  }

  const validationIcon = (state: "idle" | "valid" | "invalid", loading = false) => (
    <span className="pointer-events-none absolute right-10 top-1/2 flex -translate-y-1/2 items-center">
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
      ) : state === "valid" ? (
        <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
      ) : state === "invalid" ? (
        <AlertCircle className="h-4 w-4 text-danger" aria-hidden="true" />
      ) : null}
    </span>
  );

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {result && !result.ok && result.error && (
        <div className="rounded-[8px] border border-danger/20 bg-danger-pale px-4 py-3 text-[13px] text-danger" role="alert">
          {result.error}
        </div>
      )}

      <div>
        <label className={labelClass} htmlFor="password">New password</label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" strokeWidth={1.8} />
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onBlur={() => setPasswordTouched(true)}
            onChange={(event) => {
              setPassword(event.target.value);
              if (result) setResult(null);
            }}
            aria-invalid={passwordShowError}
            aria-describedby={passwordShowError ? "reset-password-feedback" : undefined}
            className={fieldClass(passwordState)}
            placeholder="Create a new password"
          />
          {validationIcon(passwordState, pending)}
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-5 w-5" strokeWidth={1.8} /> : <Eye className="h-5 w-5" strokeWidth={1.8} />}
          </button>
        </div>
        <div className="mt-1.5 text-[11px] text-gray-500">At least 8 characters with letters and numbers</div>
        {passwordShowError ? (
          <div id="reset-password-feedback" className={errorClass}>
            Use at least 8 characters with letters and numbers.
          </div>
        ) : result && !result.ok && result.fieldErrors?.password ? (
          <div className={errorClass}>{result.fieldErrors.password}</div>
        ) : null}
      </div>

      <div>
        <label className={labelClass} htmlFor="confirm">Confirm new password</label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" strokeWidth={1.8} />
          <input
            id="confirm"
            type={showConfirm ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirm}
            onBlur={() => setConfirmTouched(true)}
            onChange={(event) => {
              setConfirm(event.target.value);
              if (result) setResult(null);
            }}
            aria-invalid={confirmShowError}
            aria-describedby={confirmShowError ? "reset-confirm-feedback" : undefined}
            className={fieldClass(confirmState)}
            placeholder="Confirm your new password"
          />
          {validationIcon(confirmState, pending)}
          <button
            type="button"
            onClick={() => setShowConfirm(!showConfirm)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
            aria-label={showConfirm ? "Hide password" : "Show password"}
          >
            {showConfirm ? <EyeOff className="h-5 w-5" strokeWidth={1.8} /> : <Eye className="h-5 w-5" strokeWidth={1.8} />}
          </button>
        </div>
        {confirmShowError ? (
          <div id="reset-confirm-feedback" className={errorClass}>
            Passwords do not match.
          </div>
        ) : result && !result.ok && result.fieldErrors?.confirm ? (
          <div className={errorClass}>{result.fieldErrors.confirm}</div>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={pending || !formValid}
        className="inline-flex w-full h-11 items-center justify-center gap-2 rounded-[12px] bg-ink text-[14px] font-semibold text-white transition-all duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
        {pending ? "Saving…" : "Set new password"}
      </button>
    </form>
  );
}
