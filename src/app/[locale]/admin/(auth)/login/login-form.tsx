"use client";

import { useActionState, useTransition } from "react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { loginAction, type LoginFormState } from "@/lib/auth/actions";
import { loginSchema, type LoginFormValues } from "@/lib/auth/validation";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import type { Locale } from "@/i18n/routing";

export function LoginForm({ locale }: { locale: Locale }) {
  const t = useTranslations("LoginPage");
  const boundLoginAction = loginAction.bind(null, locale);
  const [ state, action, pending ] = useActionState<LoginFormState, FormData>(
    boundLoginAction,
    undefined
  );
  const [ isTransitioning, startTransition ] = useTransition();

  const fields: DynamicFieldConfig<LoginFormValues>[] = [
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
      autoComplete: "current-password",
    },
  ];

  const handleSubmit = (values: LoginFormValues) => {
    const formData = new FormData();
    formData.set("email", values.email);
    formData.set("password", values.password);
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

      <div className="mt-8">
        <DynamicForm
          fields={fields}
          schema={loginSchema}
          onSubmit={handleSubmit}
          translateError={(message) => t(`validation.${message}`)}
          submitLabel={t("submit")}
          submittingLabel={t("submitting")}
          pending={pending || isTransitioning}
          showPasswordLabel={t("showPassword")}
          hidePasswordLabel={t("hidePassword")}
          formError={state?.error ? t(`errors.${state.error}`) : undefined}
        />
      </div>

      <div className="mt-6 text-center">
        <Link
          href="/admin/forgot-password"
          className="text-sm font-medium text-brand-700 transition-colors hover:text-brand-900 hover:underline"
        >
          {t("forgotPasswordLink")}
        </Link>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <span aria-hidden className="h-px flex-1 bg-border" />
      </div>

      <p className="mt-6 text-center text-sm text-text-secondary">
        {t("noAccount")}{" "}
        <Link
          href="/admin/register"
          className="font-medium text-brand-700 transition-colors hover:text-brand-900 hover:underline"
        >
          {t("registerLink")}
        </Link>
      </p>
    </motion.main>
  );
}
