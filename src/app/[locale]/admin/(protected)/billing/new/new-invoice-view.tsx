"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Icon } from "@/components/ui/icon";
import { DynamicForm, type DynamicFieldConfig } from "@/components/ui/dynamic-form";
import { PageHeader } from "@/components/ui/page-header";
import type { InvoiceType } from "@/lib/auth/types";
import { createInvoiceAction, type BillingErrorCode } from "../actions";
import { invoiceSchema, type InvoiceFormValues } from "../validation";

export function NewInvoiceView({
  units,
  invoiceTypes,
}: {
  units: { id: string; label: string }[];
  invoiceTypes: InvoiceType[];
}) {
  const t = useTranslations("BillingPage");
  const tInvoiceTypes = useTranslations("InvoiceTypeNames");
  const router = useRouter();
  const [ formError, setFormError ] = useState<BillingErrorCode | undefined>();
  const [ isPending, startTransition ] = useTransition();

  /** Seeded types show their translated name, keyed by code; the rest show the name the admin wrote. */
  const invoiceTypeLabel = (type: InvoiceType) =>
    type.code && tInvoiceTypes.has(type.code) ? tInvoiceTypes(type.code) : type.name;
  const errorText = (code: BillingErrorCode) => (t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.INTERNAL_ERROR"));

  const fields: DynamicFieldConfig<InvoiceFormValues>[] = [
    {
      name: "unitId",
      label: t("invoiceForm.unitLabel"),
      placeholder: t("invoiceForm.unitPlaceholder"),
      type: "select",
      icon: <Icon name="house" size={18} strokeWidth={1.75} />,
      options: units.map((u) => ({ value: u.id, label: u.label })),
    },
    {
      name: "invoiceTypeId",
      label: t("invoiceForm.typeLabel"),
      placeholder: t("invoiceForm.typePlaceholder"),
      type: "select",
      icon: <Icon name="receipt" size={18} strokeWidth={1.75} />,
      options: invoiceTypes.filter((type) => type.isActive).map((type) => ({ value: type.id, label: invoiceTypeLabel(type) })),
    },
    {
      name: "description",
      label: t("invoiceForm.descriptionLabel"),
      placeholder: t("invoiceForm.descriptionPlaceholder"),
      icon: <Icon name="file-text" size={18} strokeWidth={1.75} />,
    },
    {
      name: "billingPeriod",
      label: t("invoiceForm.periodLabel"),
      placeholder: t("invoiceForm.periodPlaceholder"),
      type: "date",
      icon: <Icon name="calendar" size={18} strokeWidth={1.75} />,
    },
    {
      name: "amount",
      label: t("invoiceForm.amountLabel"),
      placeholder: t("invoiceForm.amountPlaceholder"),
      type: "number",
      icon: <Icon name="banknote" size={18} strokeWidth={1.75} />,
    },
    {
      name: "dueOn",
      label: t("invoiceForm.dueLabel"),
      placeholder: t("invoiceForm.duePlaceholder"),
      type: "date",
      icon: <Icon name="calendar-clock" size={18} strokeWidth={1.75} />,
    },
  ];

  const handleCreate = (values: InvoiceFormValues) => {
    setFormError(undefined);
    startTransition(async () => {
      const formData = new FormData();
      formData.set("unitId", values.unitId);
      formData.set("invoiceTypeId", values.invoiceTypeId);
      formData.set("description", values.description);
      formData.set("billingPeriod", values.billingPeriod);
      formData.set("amount", values.amount);
      formData.set("dueOn", values.dueOn);

      const result = await createInvoiceAction(formData);
      if (result.error || !result.invoice) {
        setFormError(result.error ?? "INTERNAL_ERROR");
        return;
      }
      router.push("/admin/billing");
    });
  };

  return (
    <div>
      <PageHeader
        icon={<Icon name="receipt" size={28} strokeWidth={1.75} />}
        title={t("addInvoice")}
        description={t("invoiceForm.description")}
        backHref="/admin/billing"
        backLabel={t("backToBilling")}
      />

      <div className="mt-8 max-w-2xl">
        <DynamicForm
          fields={fields}
          schema={invoiceSchema}
          onSubmit={handleCreate}
          translateError={(message) => t(`invoiceForm.validation.${message}`)}
          submitLabel={t("invoiceForm.submit")}
          submittingLabel={t("invoiceForm.submitting")}
          pending={isPending}
          formError={formError ? errorText(formError) : undefined}
        />
      </div>
    </div>
  );
}
