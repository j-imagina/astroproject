import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

const intlProxy = createMiddleware(routing);

const SESSION_COOKIE = "habitapp_session";
const ADMIN_HOME = "/admin";
const LOGIN_PATH = "/admin/login";

/**
 * Optimistic check only — reads the session cookie without validating it
 * against the API. The real authorization boundary is the DAL (src/lib/auth/dal.ts),
 * used by the (admin) layout and any Server Component/Action that needs the user.
 */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSessionCookie = request.cookies.has(SESSION_COOKIE);

  const localePattern = routing.locales.join("|");
  const pathWithoutLocale =
    pathname.replace(new RegExp(`^/(${localePattern})(?=/|$)`), "") || "/";
  const localePrefix = pathname.slice(0, pathname.length - pathWithoutLocale.length);

  const isLoginPath = pathWithoutLocale === LOGIN_PATH;
  const isProtectedPath = pathWithoutLocale.startsWith(ADMIN_HOME) && !isLoginPath;

  if (!hasSessionCookie && isProtectedPath) {
    return NextResponse.redirect(new URL(`${localePrefix}${LOGIN_PATH}`, request.url));
  }

  if (hasSessionCookie && isLoginPath) {
    return NextResponse.redirect(new URL(`${localePrefix}${ADMIN_HOME}`, request.url));
  }

  return intlProxy(request);
}

export const config = {
  matcher: [ "/((?!api|trpc|_next|_vercel|.*\\..*).*)" ],
};
