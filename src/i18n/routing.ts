import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: [ "en", "es" ],
  defaultLocale: "es",
});

export type Locale = (typeof routing.locales)[ number ];

/** Each language's own name, as shown in the header switcher and in Settings. */
export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  es: "Español",
};
