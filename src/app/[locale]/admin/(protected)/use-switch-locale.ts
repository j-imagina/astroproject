"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { updateMyDisplaySettingsAction } from "./settings/actions";

/**
 * Changes the UI language and saves it as the condominium's language, so the
 * header switcher and the Settings select always show the same value.
 */
export function useSwitchLocale() {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();

  return (nextLocale: Locale) => {
    if (nextLocale === locale) return;
    router.replace(pathname, { locale: nextLocale });
    // Only admins can save the condominium language. For anyone else the action is refused
    // and the language still changes for this visit.
    void updateMyDisplaySettingsAction({ language: nextLocale });
  };
}
