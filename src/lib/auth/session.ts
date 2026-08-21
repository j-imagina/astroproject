import "server-only";
import { cookies } from "next/headers";
import type { ActiveSpace, AuthSession } from "./types";

const COOKIE_NAME = "habitapp_session";
const SPACE_COOKIE_NAME = "habitapp_space";

/** What's actually stored in the cookie — the API's token pair plus expiry. */
type SessionCookiePayload = Pick<AuthSession, "accessToken" | "refreshToken" | "expiresAt">;

export async function createSessionCookie(session: AuthSession) {
  const cookieStore = await cookies();
  const payload: SessionCookiePayload = {
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    expiresAt: session.expiresAt,
  };

  cookieStore.set(COOKIE_NAME, JSON.stringify(payload), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(session.expiresAt * 1000),
  });
}

export async function getSessionCookie(): Promise<SessionCookiePayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(COOKIE_NAME)?.value;
  if (!raw) return null;

  try {
    return JSON.parse(raw) as SessionCookiePayload;
  } catch {
    return null;
  }
}

export async function deleteSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  cookieStore.delete(SPACE_COOKIE_NAME);
}

export async function setActiveSpaceCookie(space: ActiveSpace) {
  const cookieStore = await cookies();
  cookieStore.set(SPACE_COOKIE_NAME, JSON.stringify(space), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
}

export async function getActiveSpaceCookie(): Promise<ActiveSpace | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SPACE_COOKIE_NAME)?.value;
  if (!raw) return null;

  try {
    return JSON.parse(raw) as ActiveSpace;
  } catch {
    return null;
  }
}

export async function clearActiveSpaceCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SPACE_COOKIE_NAME);
}

export { COOKIE_NAME };
