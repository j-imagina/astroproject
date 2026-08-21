import type { Locale } from "@/i18n/routing";

/**
 * Single source of truth for site-wide SEO/metadata constants. Update the URL here
 * once a real domain exists — every page's metadata (canonical, OG, JSON-LD) reads
 * from this file instead of hardcoding it.
 */
export const siteConfig = {
  name: "HabitApp",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  themeColor: "#5093ac",
  ogImage: "/images/logo.png",
  locales: {
    en: { ogLocale: "en_US" },
    es: { ogLocale: "es_CO" },
  } satisfies Record<Locale, { ogLocale: string }>,
} as const;

export const siteDescriptions: Record<Locale, { title: string; description: string }> = {
  en: {
    title: "HabitApp — Condominium management",
    description:
      "HabitApp brings payments, residents and communications together in one calm, easy-to-read place.",
  },
  es: {
    title: "HabitApp — Gestión de condominios",
    description:
      "HabitApp reúne pagos, residentes y comunicaciones en un solo lugar, tranquilo y fácil de leer.",
  },
};
