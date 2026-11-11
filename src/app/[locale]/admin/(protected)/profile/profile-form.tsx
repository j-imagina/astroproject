"use client";

import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import type { AuthUser } from "@/lib/auth/types";
import { updateMyProfileAction } from "../persons/actions";
import { PhoneCountrySelect } from "./phone-country-select";
import { getPhoneCountryByCallingCode, type PhoneCountry } from "./countries";

type ProfileValues = { firstName: string; lastName: string; email: string; phoneNumber: string };

export function ProfileForm({ person, accountEmail }: { person: NonNullable<AuthUser["person"]>; accountEmail: string }) {
  const t = useTranslations("ProfilePage");
  const router = useRouter();
  const parsedPhone = person.phone?.match(/^\s*\+(\d{1,4})\s*(.*)$/);
  const savedCallingCode = parsedPhone?.[1] ?? "";
  const [ country, setCountry ] = useState<PhoneCountry | null>(null);
  const [ values, setValues ] = useState<ProfileValues>({ firstName: person.firstName, lastName: person.lastName, email: person.email ?? accountEmail, phoneNumber: parsedPhone?.[2]?.trim() ?? person.phone ?? "" });
  const [ saved, setSaved ] = useState(false);
  const [ error, setError ] = useState<string | undefined>();
  const [ isPending, startTransition ] = useTransition();

  useEffect(() => {
    let active = true;
    if (savedCallingCode) {
      void getPhoneCountryByCallingCode(savedCallingCode).then((match) => {
        if (active && match) setCountry(match);
      });
    }
    return () => { active = false; };
  }, [ person.phone, savedCallingCode ]);

  const setField = (key: keyof ProfileValues, value: string) => {
    setSaved(false);
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaved(false);
    setError(undefined);
    if (values.phoneNumber.trim() && !country) { setError(t("validation.phoneCountryRequired")); return; }
    startTransition(async () => {
      const formData = new FormData();
      formData.set("firstName", values.firstName);
      formData.set("lastName", values.lastName);
      formData.set("email", values.email);
      formData.set("phoneCode", country?.callingCode ?? "");
      formData.set("phoneNumber", values.phoneNumber);
      const result = await updateMyProfileAction(formData);
      if (result.error || !result.person) {
        setError(result.error === "VALIDATION_ERROR" ? t("validation.invalid") : t(`errors.${result.error ?? "INTERNAL_ERROR"}`));
        return;
      }
      setSaved(true);
      router.refresh();
    });
  };

  const inputClass = "h-11 w-full rounded-element border border-border bg-surface-0 px-3.5 text-sm text-text-primary outline-none transition-colors placeholder:text-text-secondary focus:border-brand-500 focus:shadow-focus";

  return (
    <div>
      <div className="mb-6 border-b border-border pb-5">
        <h2 className="font-heading text-lg font-semibold text-brand-900">{t("sectionTitle")}</h2>
        <p className="mt-1 text-sm text-text-secondary">{t("sectionDescription")}</p>
      </div>
      <form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
          {t("fields.firstName")}
          <input required maxLength={100} value={values.firstName} onChange={(event) => setField("firstName", event.target.value)} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
          {t("fields.lastName")}
          <input required maxLength={100} value={values.lastName} onChange={(event) => setField("lastName", event.target.value)} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
          {t("fields.email")}
          <input type="email" maxLength={255} value={values.email} onChange={(event) => setField("email", event.target.value)} className={inputClass} />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text-primary">{t("fields.phone")}</span>
          <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-end gap-2">
            <PhoneCountrySelect value={country} onChange={setCountry} label={t("fields.countryCode")} searchPlaceholder={t("fields.countrySearch")} emptyLabel={t("fields.noCountries")} />
            <input type="tel" maxLength={30} value={values.phoneNumber} onChange={(event) => setField("phoneNumber", event.target.value)} placeholder={t("fields.phoneNumber")} aria-label={t("fields.phoneNumber")} className={inputClass} />
          </div>
        </div>
        {error && <p className="sm:col-span-2 text-sm font-medium text-text-danger" role="alert">{error}</p>}
        <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
          <button type="submit" disabled={isPending} className="btn-gradient inline-flex h-11 items-center justify-center gap-2 rounded-pill px-5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-60">
            {isPending ? <Icon name="loader-circle" size={17} className="animate-spin" /> : null}
            {isPending ? t("saving") : t("save")}
          </button>
          <AnimatePresence>
            {saved && <motion.p initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: 0.18 }} className="text-sm font-medium text-emerald-700" role="status">{t("saved")}</motion.p>}
          </AnimatePresence>
        </div>
      </form>
    </div>
  );
}
