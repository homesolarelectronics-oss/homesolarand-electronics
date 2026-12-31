import type { ZodError } from "zod";
import { AdminAuthError } from "@/lib/admin/auth";
import { logServerError } from "@/lib/server-log";

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function actionOk<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function actionError(error: string, fieldErrors?: Record<string, string>): ActionResult<never> {
  return { ok: false, error, ...(fieldErrors ? { fieldErrors } : {}) };
}

export function fieldErrorsFromZod(error: ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.join(".") : "form";
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

/**
 * Maps unexpected failures to a safe, user-facing message. Only curated
 * AdminAuthError messages are surfaced; raw driver/runtime errors can include
 * connection strings, stack details or internal module paths and must never
 * reach the browser.
 */
export function actionErrorFromUnknown(error: unknown): ActionResult<never> {
  if (error instanceof AdminAuthError) {
    return actionError(error.message);
  }
  if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
    return actionError("A record with this unique value already exists.");
  }
  logServerError("action", error);
  return actionError("Something went wrong. Please try again.");
}

export async function runAdminAction<T>(
  handler: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    return await handler();
  } catch (error) {
    return actionErrorFromUnknown(error);
  }
}

export async function runAction<T>(
  handler: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    return await handler();
  } catch (error) {
    return actionErrorFromUnknown(error);
  }
}
