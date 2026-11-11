import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

const intlProxy = createMiddleware(routing);

const SESSION_COOKIE = "habitapp_session";
const ADMIN_HOME = "/admin";
const LOGIN_PATH = "/admin/login";
const PUBLIC_AUTH_PATHS = [
  LOGIN_PATH,
  "/admin/register",
  "/admin/forgot-password",
  "/admin/reset-password",
];

/**
 * Optimistic check only — reads the session cookie without validating it
 * against the API. The real authorization boundary is the DAL (src/lib/auth/dal.ts),
 * used by the (admin) layout and any Server Component/Action that needs the user.
 */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get(SESSION_COOKIE)?.value;
  let sessionExpired = false;
  if (sessionCookie) {
    try {
      const payload = JSON.parse(sessionCookie) as { expiresAt?: number };
      sessionExpired = typeof payload.expiresAt === "number" && payload.expiresAt <= Math.floor(Date.now() / 1000);
    } catch {
      sessionExpired = true;
    }
  }

  const localePattern = routing.locales.join("|");
  const pathWithoutLocale =
    pathname.replace(new RegExp(`^/(${localePattern})(?=/|$)`), "") || "/";
  const localePrefix = pathname.slice(0, pathname.length - pathWithoutLocale.length);

  const isPublicAuthPath = PUBLIC_AUTH_PATHS.some(
    (path) => pathWithoutLocale === path || pathWithoutLocale.startsWith(`${path}/`)
  );
  const isProtectedPath = pathWithoutLocale.startsWith(ADMIN_HOME) && !isPublicAuthPath;

  if ((!sessionCookie || sessionExpired) && isProtectedPath) {
    const destination = pathWithoutLocale + request.nextUrl.search;
    const loginUrl = new URL(`${localePrefix}${LOGIN_PATH}`, request.url);
    loginUrl.searchParams.set("returnTo", destination);
    return NextResponse.redirect(loginUrl);
  }

  // Redirecting an existing session away from the login page is handled by
  // that page itself (src/app/[locale]/admin/(auth)/login/page.tsx), which
  // calls getCurrentUser() to validate the cookie against the real API —
  // doing it here too, on cookie presence alone, caused a redirect loop
  // whenever the cookie was stale/invalid (this proxy has no way to know).

  return intlProxy(request);
}

export const config = {
  matcher: [ "/((?!api|trpc|_next|_vercel|.*\\..*).*)" ],
};
