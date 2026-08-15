"use client";

import { useTranslations } from "next-intl";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/routing";

export function LogoutButton({ locale }: { locale: Locale }) {
  const t = useTranslations("AdminPage");
  const boundLogoutAction = logoutAction.bind(null, locale);

  return (
    <form action={boundLogoutAction}>
      <Button type="submit" intent="outline" icon={<LogOut size={16} strokeWidth={1.75} />}>
        {t("logout")}
      </Button>
    </form>
  );
}
