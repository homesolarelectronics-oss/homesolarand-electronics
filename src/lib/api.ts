import { NextResponse } from "next/server";
import type { ZodError } from "zod";

export function apiError(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ error: message, ...(details ? { details } : {}) }, { status });
}

/** Generic, leak-free response for unexpected API failures. */
export function apiServerError(message = "Something went wrong. Please try again.") {
  return NextResponse.json(
    { error: message },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

/** Same safe 500 shape used by admin JSON endpoints (`{ ok, error }`). */
export function adminApiServerError(message = "Something went wrong. Please try again.") {
  return NextResponse.json(
    { ok: false, error: message },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

export function zodDetails(error: ZodError) {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}
