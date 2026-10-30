"use client";

import { useActionState, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import {
  checkClaimableAction,
  claimProfileAction,
  type ClaimProfileFormState,
} from "@/lib/auth/actions";
import {
  checkClaimableFormSchema,
  claimProfileSchema,
  type CheckClaimableFormValues,
  type ClaimProfileFormValues,
} from "@/lib/auth/validation";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import type { ApiErrorCode, Country, DocumentType } from "@/lib/auth/types";
import type { Locale } from "@/i18n/routing";

type Step =
  | { name: "document" }
  | { name: "alreadyClaimed" }
  | { name: "profile"; documentTypeId: string; documentNumber: string };

export function ClaimProfileForm({
  locale,
  countries,
  documentTypes,
}: {
  locale: Locale;
  countries: Country[];
  documentTypes: DocumentType[];
}) {
  const t = useTranslations("ClaimProfilePage");
  const [ step, setStep ] = useState<Step>({ name: "document" });
  const [ checkError, setCheckError ] = useState<ApiErrorCode | "document_not_found" | undefined>();
  const [ isChecking, startCheck ] = useTransition();
  // The chosen country narrows the document types. Set from the country select.
  const [ countryId, setCountryId ] = useState<string | undefined>();
  const [ documentMismatch, setDocumentMismatch ] = useState(false);

  const documentFields: DynamicFieldConfig<CheckClaimableFormValues>[] = [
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
      label: t("documentNumberLabel"),
      placeholder: t("documentNumberPlaceholder"),
      type: "text",
      icon: <Icon name="id-card" size={18} strokeWidth={1.75} />,
      autoComplete: "off",
    },
  ];

  const handleCheckDocument = (values: CheckClaimableFormValues) => {
    const belongs = documentTypes.some(
      (docType) => docType.id === values.documentTypeId && docType.countryId === values.countryId
    );
    setDocumentMismatch(!belongs);
    if (!belongs) return;

    setCheckError(undefined);
    startCheck(async () => {
      const formData = new FormData();
      formData.set("documentTypeId", values.documentTypeId);
      formData.set("documentNumber", values.documentNumber);

      const result = await checkClaimableAction(formData);
      if (result.error) {
        setCheckError(result.error);
        return;
      }

      if (result.code === "CLAIMABLE") {
        setStep({
          name: "profile",
          documentTypeId: values.documentTypeId,
          documentNumber: values.documentNumber,
        });
      } else if (result.code === "ALREADY_CLAIMED") {
        setStep({ name: "alreadyClaimed" });
      } else {
        setCheckError("document_not_found");
      }
    });
  };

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
        <Icon name="user-check" size={24} strokeWidth={1.75} />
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

      <AnimatePresence mode="wait">
        {step.name === "document" && (
          <motion.div
            key="document"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.2 }}
            className="mt-8"
          >
            <DynamicForm
              fields={documentFields}
              schema={checkClaimableFormSchema}
              onFieldChange={(name, value) => {
                if (name === "countryId") setCountryId(value);
              }}
              onSubmit={handleCheckDocument}
              translateError={(message) => t(`validation.${message}`)}
              submitLabel={t("checkSubmit")}
              submittingLabel={t("checkSubmitting")}
              pending={isChecking}
              formError={
                documentMismatch
                  ? t("documentTypeMismatch")
                  : checkError
                  ? checkError === "document_not_found"
                    ? t("notClaimableMessage")
                    : t(`errors.${checkError}`)
                  : undefined
              }
            />
          </motion.div>
        )}

        {step.name === "alreadyClaimed" && (
          <motion.div
            key="alreadyClaimed"
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 8 }}
            transition={{ duration: 0.2 }}
            className="mt-8 flex flex-col gap-4"
          >
            <p className="rounded-pill bg-brand-50 px-4 py-3 text-sm font-medium text-brand-700">
              {t("alreadyClaimedMessage")}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link
                href="/admin/login"
                className="flex-1 rounded-pill bg-brand-700 px-4 py-2.5 text-center text-sm font-medium text-white transition-colors hover:bg-brand-900"
              >
                {t("loginLink")}
              </Link>
              <Link
                href="/admin/forgot-password"
                className="flex-1 rounded-pill border border-border px-4 py-2.5 text-center text-sm font-medium text-text-primary transition-colors hover:bg-surface-1"
              >
                {t("recoverLink")}
              </Link>
            </div>
            <button
              type="button"
              onClick={() => setStep({ name: "document" })}
              className="text-center text-sm font-medium text-text-secondary hover:text-brand-700"
            >
              {t("tryAnotherDocument")}
            </button>
          </motion.div>
        )}

        {step.name === "profile" && (
          <ProfileStep
            key="profile"
            locale={locale}
            documentTypeId={step.documentTypeId}
            documentNumber={step.documentNumber}
            t={t}
          />
        )}
      </AnimatePresence>

      <p className="mt-6 text-center text-sm text-text-secondary">
        {t("wrongPage")}{" "}
        <Link href="/admin/register" className="font-medium text-brand-700 hover:underline">
          {t("foundingAdminLink")}
        </Link>
      </p>
    </motion.main>
  );
}

function ProfileStep({
  locale,
  documentTypeId,
  documentNumber,
  t,
}: {
  locale: Locale;
  documentTypeId: string;
  documentNumber: string;
  t: ReturnType<typeof useTranslations>;
}) {
  const boundClaimProfileAction = claimProfileAction.bind(null, locale, documentTypeId, documentNumber);
  const [ claimState, claimAction, claimPending ] = useActionState<ClaimProfileFormState, FormData>(
    boundClaimProfileAction,
    undefined
  );
  const [ isTransitioning, startTransition ] = useTransition();

  const profileFields: DynamicFieldConfig<ClaimProfileFormValues>[] = [
    {
      name: "firstName",
      label: t("firstNameLabel"),
      placeholder: t("firstNamePlaceholder"),
      type: "text",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
      autoComplete: "given-name",
    },
    {
      name: "lastName",
      label: t("lastNameLabel"),
      placeholder: t("lastNamePlaceholder"),
      type: "text",
      icon: <Icon name="user" size={18} strokeWidth={1.75} />,
      autoComplete: "family-name",
    },
    {
      name: "phone",
      label: t("phoneLabel"),
      placeholder: t("phonePlaceholder"),
      type: "tel",
      icon: <Icon name="phone" size={18} strokeWidth={1.75} />,
      autoComplete: "tel",
    },
    {
      name: "email",
      label: t("emailLabel"),
      placeholder: t("emailPlaceholder"),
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

  const handleSubmitProfile = (values: ClaimProfileFormValues) => {
    const formData = new FormData();
    formData.set("firstName", values.firstName);
    formData.set("lastName", values.lastName);
    if (values.phone) formData.set("phone", values.phone);
    formData.set("email", values.email);
    formData.set("password", values.password);
    formData.set("confirmPassword", values.confirmPassword);
    startTransition(() => claimAction(formData));
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 8 }}
      transition={{ duration: 0.2 }}
      className="mt-8"
    >
      <p className="mb-4 flex items-center gap-2 rounded-pill bg-brand-50 px-3 py-2 text-xs font-medium text-brand-700">
        <Icon name="check-circle-2" size={14} strokeWidth={2} />
        {t("documentConfirmed")}
      </p>
      <DynamicForm
        fields={profileFields}
        schema={claimProfileSchema}
        onSubmit={handleSubmitProfile}
        translateError={(message) => t(`validation.${message}`)}
        submitLabel={t("submit")}
        submittingLabel={t("submitting")}
        pending={claimPending || isTransitioning}
        showPasswordLabel={t("showPassword")}
        hidePasswordLabel={t("hidePassword")}
        formError={claimState?.error ? t(`errors.${claimState.error}`) : undefined}
      />
    </motion.div>
  );
}
