import "server-only";
import { cache } from "react";
import { getSessionCookie } from "./session";
import { me } from "./api";
import type { AuthUser } from "./types";

/**
 * Verifies the session cookie against the API (GET /api/auth/me) and returns the
 * authenticated user, or null. Memoized per request with React's `cache` so
 * multiple Server Components in the same render only pay for one lookup.
 *
 * This — not proxy.ts — is the real authorization boundary: proxy.ts only reads
 * the cookie optimistically to redirect early.
 */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await me(session.accessToken);
  } catch {
    return null;
  }
});
