import { unstable_rethrow } from "next/navigation";

/**
 * Central server-side error logging. Only the error class name is recorded so
 * connection strings, credentials, request bodies or provider payloads can
 * never end up in logs. Never call this from client components.
 *
 * Next.js signals dynamic rendering, redirects and not-found via exceptions;
 * they must propagate so the framework can finish the request correctly.
 */
export function logServerError(scope: string, error: unknown) {
  unstable_rethrow(error);
  if (process.env.NODE_ENV === "test") return;
  const detail = error instanceof Error ? error.name : typeof error;
  console.error(`[${scope}]`, detail);
}
