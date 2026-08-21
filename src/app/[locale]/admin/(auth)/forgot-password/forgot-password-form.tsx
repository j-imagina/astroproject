"use client";

import { useActionState, useTransition } from "react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { forgotPasswordAction, type ForgotPasswordFormState } from "@/lib/auth/actions";
import { forgotPasswordSchema, type ForgotPasswordFormValues } from "@/lib/auth/validation";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import type { Locale } from "@/i18n/routing";

export function ForgotPasswordForm({ locale }: { locale: Locale }) {
  const t = useTranslations("ForgotPasswordPage");
  const boundForgotPasswordAction = forgotPasswordAction.bind(null, locale);
  const [ state, action, pending ] = useActionState<ForgotPasswordFormState, FormData>(
    boundForgotPasswordAction,
    undefined
  );
  const [ isTransitioning, startTransition ] = useTransition();

  const fields: DynamicFieldConfig<ForgotPasswordFormValues>[] = [
    {
      name: "email",
      placeholder: t("emailPlaceholder"),
      label: t("emailLabel"),
      type: "email",
      icon: <Icon name="mail" size={18} strokeWidth={1.75} />,
      autoComplete: "email",
    },
  ];

  const handleSubmit = (values: ForgotPasswordFormValues) => {
    const formData = new FormData();
    formData.set("email", values.email);
    startTransition(() => action(formData));
  };

  return (
    <motion.main
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [ 0.22, 1, 0.36, 1 ] }}
      className="w-full max-w-lg rounded-card bg-surface-0 p-8 shadow-[0_8px_24px_rgba(80,147,172,0.10),0_2px_6px_rgba(80,147,172,0.06)]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.6, rotate: -8 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ duration: 0.5, delay: 0.05, ease: [ 0.22, 1, 0.36, 1 ] }}
        className="flex h-12 w-12 items-center justify-center rounded-element bg-brand-50 text-brand-500"
      >
        <Icon name="key-round" size={24} strokeWidth={1.75} />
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

      {state?.success ? (
        <motion.p
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-8 rounded-pill bg-brand-50 px-4 py-3 text-sm font-medium text-brand-700"
        >
          {t("successMessage")}
        </motion.p>
      ) : (
        <div className="mt-8">
          <DynamicForm
            fields={fields}
            schema={forgotPasswordSchema}
            onSubmit={handleSubmit}
            translateError={(message) => t(`validation.${message}`)}
            submitLabel={t("submit")}
            submittingLabel={t("submitting")}
            pending={pending || isTransitioning}
            formError={state?.error ? t(`errors.${state.error}`) : undefined}
          />
        </div>
      )}

      <p className="mt-6 text-center text-sm text-text-secondary">
        <Link href="/admin/login" className="font-medium text-brand-700 hover:underline">
          {t("backToLogin")}
        </Link>
      </p>
    </motion.main>
  );
}
