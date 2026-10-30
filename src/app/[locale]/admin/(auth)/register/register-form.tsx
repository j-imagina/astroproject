"use client";

import { useActionState, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { registerAction, type RegisterFormState } from "@/lib/auth/actions";
import {
  registerIdentitySchema,
  registerAccountSchema,
  type RegisterIdentityFormValues,
  type RegisterAccountFormValues,
} from "@/lib/auth/validation";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { cn } from "@/lib/cn";
import type { Locale } from "@/i18n/routing";
import type { Country, DocumentType } from "@/lib/auth/types";

type Step = { name: "identity" } | { name: "account"; identity: RegisterIdentityFormValues };

export function RegisterForm({
  locale,
  countries,
  documentTypes,
}: {
  locale: Locale;
  countries: Country[];
  documentTypes: DocumentType[];
}) {
  const t = useTranslations("RegisterPage");
  const [ step, setStep ] = useState<Step>({ name: "identity" });
  // The chosen country narrows the document types. Set from the country select.
  const [ countryId, setCountryId ] = useState<string | undefined>();
  const [ identityError, setIdentityError ] = useState<string | undefined>();

  const identityFields: DynamicFieldConfig<RegisterIdentityFormValues>[] = [
    {
      name: "firstName",
      placeholder: t("firstNamePlaceholder"),
      label: t("firstNameLabel"),
      type: "text",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
      autoComplete: "given-name",
    },
    {
      name: "lastName",
      placeholder: t("lastNamePlaceholder"),
      label: t("lastNameLabel"),
      type: "text",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
      autoComplete: "family-name",
    },
    {
      name: "countryId",
      label: t("countryLabel"),
      placeholder: t("countryPlaceholder"),
      hint: t("countryHint"),
      type: "select",
      icon: <Icon name="globe" size={18} strokeWidth={1.75} />,
      options: countries.map((country) => ({ value: country.id, label: country.name })),
    },
    {
      name: "documentTypeId",
      label: t("documentTypeLabel"),
      placeholder: t("documentTypePlaceholder"),
      type: "select",
      icon: <Icon name="id-card" size={18} strokeWidth={1.75} />,
      options: documentTypes.filter((docType) => docType.countryId === countryId).map((docType) => ({
        value: docType.id,
        label: docType.code && t.has(`documentTypes.${docType.code}`)
          ? t(`documentTypes.${docType.code}`)
          : docType.name,
      })),
    },
    {
      name: "documentNumber",
      placeholder: t("documentNumberPlaceholder"),
      label: t("documentNumberLabel"),
      type: "text",
      icon: <Icon name="id-card" size={18} strokeWidth={1.75} />,
      autoComplete: "off",
    },
  ];

  return (
    <motion.main
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [ 0.22, 1, 0.36, 1 ] }}
      className="w-full max-w-lg rounded-card bg-surface-0 p-8 shadow-card"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.6, rotate: -8 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ duration: 0.5, delay: 0.05, ease: [ 0.22, 1, 0.36, 1 ] }}
        className="flex h-12 w-12 items-center justify-center rounded-element bg-brand-50 text-brand-500"
      >
        <Icon name="building-2" size={24} strokeWidth={1.75} />
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.1 }}
        className="mt-4 font-heading text-sm font-semibold uppercase tracking-wide text-brand-500"
      >
        {t("eyebrow")}
      </motion.p>

      <motion.h1
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.15 }}
        className="mt-2 font-heading text-2xl font-semibold text-text-primary"
      >
        {t("title")}
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.2 }}
        className="mt-3 text-sm leading-relaxed text-text-secondary"
      >
        {t("description")}
      </motion.p>

      <div className="mt-6 flex items-center gap-2">
        <span className="flex h-7 shrink-0 items-center gap-1 rounded-full border-2 border-brand-500 px-2 text-[11px] font-bold text-brand-700">
          {step.name === "account" ? (
            <Icon name="check" size={13} strokeWidth={2.5} />
          ) : (
            <>
              <Icon name="user" size={13} strokeWidth={2.25} />
              1
            </>
          )}
        </span>
        <span className="h-1.5 flex-1 rounded-full bg-brand-500" />
        <span
          className={cn(
            "flex h-7 shrink-0 items-center gap-1 rounded-full border-2 px-2 text-[11px] font-bold",
            step.name === "account" ? "border-brand-500 text-brand-700" : "border-border text-text-secondary"
          )}
        >
          <Icon name="lock" size={13} strokeWidth={2.25} />
          2
        </span>
        <span className={cn("h-1.5 flex-1 rounded-full", step.name === "account" ? "bg-brand-500" : "bg-border")} />
      </div>

      <AnimatePresence mode="wait">
        {step.name === "identity" && (
          <motion.div
            key="identity"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.2 }}
            className="mt-6"
          >
            <DynamicForm
              fields={identityFields}
              schema={registerIdentitySchema}
              onFieldChange={(name, value) => {
                if (name === "countryId") setCountryId(value);
              }}
              onSubmit={(values) => {
                // A document type picked before changing the country may no longer belong to it.
                const belongs = documentTypes.some(
                  (docType) => docType.id === values.documentTypeId && docType.countryId === values.countryId
                );
                if (!belongs) {
                  setIdentityError(t("documentTypeMismatch"));
                  return;
                }
                setIdentityError(undefined);
                setStep({ name: "account", identity: values });
              }}
              formError={identityError}
              translateError={(message) => t(`validation.${message}`)}
              submitLabel={t("continueStep")}
            />
          </motion.div>
        )}

        {step.name === "account" && (
          <AccountStep
            key="account"
            locale={locale}
            identity={step.identity}
            onBack={() => setStep({ name: "identity" })}
            t={t}
          />
        )}
      </AnimatePresence>

      <p className="mt-6 text-center text-sm text-text-secondary">
        {t("haveAccount")}{" "}
        <Link href="/admin/login" className="font-medium text-brand-700 hover:underline">
          {t("loginLink")}
        </Link>
      </p>

      <div className="mt-4 border-t border-border pt-4 text-center">
        <p className="text-sm text-text-secondary">{t("invitedByAdmin")}</p>
        <Link
          href="/admin/register/claim"
          className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"
        >
          <Icon name="user-check" size={15} strokeWidth={1.75} />
          {t("claimProfileLink")}
        </Link>
      </div>
    </motion.main>
  );
}

function AccountStep({
  locale,
  identity,
  onBack,
  t,
}: {
  locale: Locale;
  identity: RegisterIdentityFormValues;
  onBack: () => void;
  t: ReturnType<typeof useTranslations>;
}) {
  const boundRegisterAction = registerAction.bind(null, locale);
  const [ state, action, pending ] = useActionState<RegisterFormState, FormData>(
    boundRegisterAction,
    undefined
  );
  const [ isTransitioning, startTransition ] = useTransition();

  const accountFields: DynamicFieldConfig<RegisterAccountFormValues>[] = [
    {
      name: "email",
      placeholder: t("emailPlaceholder"),
      label: t("emailLabel"),
      type: "email",
      icon: <Icon name="mail" size={18} strokeWidth={1.75} />,
      autoComplete: "email",
    },
    {
      name: "password",
      label: t("passwordLabel"),
      placeholder: t("passwordPlaceholder"),
      type: "password",
      icon: <Icon name="lock" size={18} strokeWidth={1.75} />,
      autoComplete: "new-password",
    },
    {
      name: "confirmPassword",
      label: t("confirmPasswordLabel"),
      placeholder: t("confirmPasswordPlaceholder"),
      type: "password",
      icon: <Icon name="lock" size={18} strokeWidth={1.75} />,
      autoComplete: "new-password",
    },
  ];

  const handleSubmit = (values: RegisterAccountFormValues) => {
    const formData = new FormData();
    formData.set("firstName", identity.firstName);
    formData.set("lastName", identity.lastName);
    formData.set("documentTypeId", identity.documentTypeId);
    formData.set("documentNumber", identity.documentNumber);
    formData.set("email", values.email);
    formData.set("password", values.password);
    formData.set("confirmPassword", values.confirmPassword);
    startTransition(() => action(formData));
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 8 }}
      transition={{ duration: 0.2 }}
      className="mt-6"
    >
      <button
        type="button"
        onClick={onBack}
        className="mb-4 flex items-center gap-1.5 text-sm font-medium text-text-secondary transition-colors hover:text-brand-700"
      >
        <Icon name="arrow-left" size={15} strokeWidth={1.75} />
        {t("backStep")}
      </button>
      <DynamicForm
        fields={accountFields}
        schema={registerAccountSchema}
        onSubmit={handleSubmit}
        translateError={(message) => t(`validation.${message}`)}
        submitLabel={t("submit")}
        submittingLabel={t("submitting")}
        pending={pending || isTransitioning}
        showPasswordLabel={t("showPassword")}
        hidePasswordLabel={t("hidePassword")}
        formError={state?.error ? t(`errors.${state.error}`) : undefined}
      />
    </motion.div>
  );
}
