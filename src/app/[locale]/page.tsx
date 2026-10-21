"use client";

import { useTranslations } from "next-intl";

export default function Home() {
  const t = useTranslations("HomePage");

  return (
    <div className="flex flex-1 items-center justify-center bg-surface-1 px-6 py-16">
      <main className="w-full max-w-md rounded-card bg-surface-0 p-8 shadow-card">
        <p className="font-heading text-sm font-semibold uppercase tracking-wide text-brand-500">
          {t("eyebrow")}
        </p>

        <h1 className="mt-2 font-heading text-2xl font-semibold text-text-primary">
          {t("title")}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-text-secondary">
          {t("description")}
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          <span className="rounded-pill bg-bg-success px-3 py-1.5 text-xs font-medium text-text-success">
            {t("statusUpToDate")}
          </span>
          <span className="rounded-pill bg-bg-danger px-3 py-1.5 text-xs font-medium text-text-danger">
            {t("statusOverdue")}
          </span>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button
          onClick={() => {
            window.location.href = "/en/admin";
          }}
            type="button"
            className="rounded-element bg-brand-700 px-6 py-3.5 text-sm font-medium text-white shadow-button transition-colors hover:bg-brand-900"
          >
            {t("primaryAction")}
          </button>
          <button
            type="button"
            className="rounded-element border border-border px-6 py-3.5 text-sm font-medium text-text-primary transition-colors hover:bg-surface-1"
          >
            {t("secondaryAction")}
          </button>
        </div>
      </main>
    </div>
  );
}
