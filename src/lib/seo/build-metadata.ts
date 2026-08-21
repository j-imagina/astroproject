import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { routing } from "@/i18n/routing";
import { siteConfig } from "./site-config";

export interface PageSeoOptions {
  locale: Locale;
  /** Page-specific title. Rendered through the root layout's "%s | HabitApp" template. */
  title: string;
  description: string;
  /** Path relative to the locale root, e.g. "/admin" or "/". Defaults to "/". */
  path?: string;
  /** Set true for private/admin pages that must never be indexed. */
  noIndex?: boolean;
  /** Absolute or root-relative image path for Open Graph/Twitter cards. */
  image?: string;
}

/**
 * Builds a per-page Metadata object from a small set of props, wiring canonical URL,
 * locale alternates, Open Graph, and Twitter cards consistently. Call this from any
 * page/layout's `generateMetadata` (or assign its return to the static `metadata`
 * export when the values don't depend on request data) instead of hand-writing
 * `<head>` tags — see head.md for the shape of tags this replaces.
 */
export function buildMetadata({
  locale,
  title,
  description,
  path = "/",
  noIndex = false,
  image = siteConfig.ogImage,
}: PageSeoOptions): Metadata {
  const normalizedPath = path === "/" ? "" : path;
  const canonicalPath = `/${locale}${normalizedPath}`;
  const ogLocale = siteConfig.locales[locale].ogLocale;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
      languages: Object.fromEntries(
        routing.locales.map((l) => [l, `/${l}${normalizedPath}`])
      ),
    },
    openGraph: {
      title,
      description,
      url: canonicalPath,
      siteName: siteConfig.name,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
      locale: ogLocale,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
    robots: noIndex
      ? { index: false, follow: false }
      : { index: true, follow: true },
  };
}
