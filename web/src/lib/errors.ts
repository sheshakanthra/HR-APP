import { ApiError } from "./api";

// Statuses where the API's own message is written for the person reading it.
const READABLE = new Set([400, 403, 404, 409, 429, 503]);

/** The session ended and couldn't be renewed, so trying again won't help. */
export function needsSignIn(err: unknown): boolean {
  return err instanceof ApiError && err.status === 401;
}

/** What went wrong and what to do about it, in plain words. Text passes straight through. */
export function describeError(err: unknown): string {
  if (typeof err === "string") return err;
  if (!(err instanceof ApiError)) return "Can't reach the server. Check your connection and try again.";
  if (READABLE.has(err.status)) return err.detail;
  if (needsSignIn(err)) return "Your session has expired. Sign in again to continue.";
  if (err.status === 422) return "Some details weren't accepted. Check them and try again.";
  return `The server had a problem (error ${err.status}). Try again in a moment.`;
}
