"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import type { AuthUser, Country } from "@/lib/auth/types";
import { deleteMyProfileImageAction, getMyProfileImageUrlAction, updateMyProfileAction, uploadMyProfileImageAction } from "../persons/actions";
import { PhoneCountrySelect } from "./phone-country-select";
import type { PhoneCountry } from "./phone-country-select";

type ProfileValues = { firstName: string; lastName: string; email: string; phoneNumber: string };

export function ProfileForm({ person, accountEmail, countries, hasProfileImage, initialImageUrl }: { person: NonNullable<AuthUser["person"]>; accountEmail: string; countries: Country[]; hasProfileImage: boolean; initialImageUrl?: string }) {
  const t = useTranslations("ProfilePage");
  const router = useRouter();
  const parsedPhone = person.phone?.match(/^\s*\+(\d{1,4})\s*(.*)$/);
  const savedCallingCode = parsedPhone?.[1] ?? "";
  const sortedCountries = countries
    .filter((item): item is Country & { callingCode: string } => Boolean(item.callingCode))
    .sort((a, b) => a.name.localeCompare(b.name));
  const [ country, setCountry ] = useState<PhoneCountry | null>(() => {
    const match = sortedCountries.find((item) => item.callingCode.replace(/\D/g, "") === savedCallingCode);
    return match ? { ...match, alpha3: match.isoCode, flagUrl: match.flagSvgUrl ?? "" } : null;
  });
  const [ values, setValues ] = useState<ProfileValues>({ firstName: person.firstName, lastName: person.lastName, email: person.email ?? accountEmail, phoneNumber: parsedPhone?.[2]?.trim() ?? person.phone ?? "" });
  const [ saved, setSaved ] = useState(false);
  const [ error, setError ] = useState<string | undefined>();
  const [ imageUrl, setImageUrl ] = useState(initialImageUrl);
  const [ imageError, setImageError ] = useState<string | undefined>();
  const hasPhoto = Boolean(imageUrl || hasProfileImage);
  const [ isPending, startTransition ] = useTransition();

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

  const handleImage = (file: File) => {
    setImageError(undefined);
    if (![ "image/jpeg", "image/png", "image/webp" ].includes(file.type)) {
      setImageError(t("image.errors.FILE_TYPE_NOT_ALLOWED"));
      return;
    }
    const formData = new FormData();
    formData.set("file", file);
    startTransition(async () => {
      const result = await uploadMyProfileImageAction(formData);
      if (result.error) { setImageError(t(`image.errors.${result.error}`)); return; }
      const fresh = await getMyProfileImageUrlAction();
      if (fresh.url) setImageUrl(fresh.url);
      else setImageError(t(`image.errors.${fresh.error ?? "INTERNAL_ERROR"}`));
      router.refresh();
    });
  };

  const removeImage = () => {
    setImageError(undefined);
    startTransition(async () => {
      const result = await deleteMyProfileImageAction();
      if (result.error) { setImageError(t(`image.errors.${result.error}`)); return; }
      setImageUrl(undefined);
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
      <section className="mb-7 flex flex-wrap items-center gap-5" aria-label={t("image.title")}>
        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-brand-500 to-brand-900 font-heading text-2xl font-bold text-white ring-4 ring-brand-50">
          {imageUrl ? <span role="img" aria-label={t("image.previewAlt")} className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${imageUrl}")` }} /> : `${person.firstName[0] ?? ""}${person.lastName[0] ?? ""}`.toUpperCase()}
        </div>
        <div className="flex flex-col items-start gap-2">
          {!hasPhoto && (
            <>
              <h3 className="font-semibold text-brand-900">{t("image.title")}</h3>
              <p className="text-sm text-text-secondary">{t("image.description")}</p>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            <label className="btn-gradient inline-flex h-10 cursor-pointer items-center gap-2 rounded-pill px-4 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 has-[:disabled]:pointer-events-none has-[:disabled]:opacity-60">
              <Icon name="image-up" size={16} />{isPending ? t("image.uploading") : t(hasPhoto ? "image.change" : "image.upload")}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={isPending} onChange={(event) => { const file = event.target.files?.[0]; if (file) handleImage(file); event.target.value = ""; }} />
            </label>
            {hasPhoto && <button type="button" onClick={removeImage} disabled={isPending} className="h-10 rounded-pill border border-border px-4 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-1 disabled:opacity-60">{t("image.remove")}</button>}
          </div>
          {imageError && <p role="alert" className="text-sm font-medium text-text-danger">{imageError}</p>}
        </div>
      </section>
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
          <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-end gap-2">
            <PhoneCountrySelect countries={sortedCountries.map((item) => ({ ...item, alpha3: item.isoCode, flagUrl: item.flagSvgUrl ?? "", callingCode: item.callingCode }))} value={country} onChange={setCountry} label={t("fields.countryCode")} searchPlaceholder={t("fields.countrySearch")} emptyLabel={t("fields.noCountries")} />
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-text-primary">{t("fields.phone")}</span>
                <input type="tel" maxLength={30} value={values.phoneNumber} onChange={(event) => setField("phoneNumber", event.target.value)} placeholder={t("fields.phoneNumber")} aria-label={t("fields.phoneNumber")} className={inputClass} />
              </div>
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
