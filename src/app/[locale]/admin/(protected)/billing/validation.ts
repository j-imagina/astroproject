import { z } from "zod";

/** A positive amount with at most two decimals, entered as text so the form keeps what the user typed. */
const amountField = z
  .string({ message: "required" })
  .trim()
  .min(1, "required")
  .refine((value) => /^\d+(\.\d{1,2})?$/.test(value) && Number(value) > 0, "invalidAmount");

export const invoiceSchema = z
  .object({
    unitId: z.string({ message: "required" }).min(1, "required"),
    invoiceTypeId: z.string({ message: "required" }).min(1, "required"),
    description: z.string({ message: "required" }).trim().min(1, "required").max(120, "tooLong"),
    billingPeriod: z.string({ message: "required" }).min(1, "required"),
    amount: amountField,
    dueOn: z.string({ message: "required" }).min(1, "required"),
  })
  .refine((values) => !values.billingPeriod || !values.dueOn || values.dueOn >= values.billingPeriod, {
    message: "dueBeforePeriod",
    path: [ "dueOn" ],
  });

export type InvoiceFormValues = z.infer<typeof invoiceSchema>;

/** Batch invoice form. `target` is "all", or "<kind>:<id>" for a tower, unit type or label. */
export const batchInvoiceSchema = z
  .object({
    target: z.string({ message: "required" }).min(1, "required"),
    invoiceTypeId: z.string({ message: "required" }).min(1, "required"),
    description: z.string({ message: "required" }).trim().min(1, "required").max(120, "tooLong"),
    billingPeriod: z.string({ message: "required" }).min(1, "required"),
    amount: amountField,
    dueOn: z.string({ message: "required" }).min(1, "required"),
  })
  .refine((values) => !values.billingPeriod || !values.dueOn || values.dueOn >= values.billingPeriod, {
    message: "dueBeforePeriod",
    path: [ "dueOn" ],
  });

export type BatchInvoiceFormValues = z.infer<typeof batchInvoiceSchema>;

export const PAYMENT_METHODS = [ "cash", "bank_transfer", "card", "pse" ] as const;

export const paymentSchema = z.object({
  amount: amountField,
  paidAt: z.string({ message: "required" }).min(1, "required"),
  paymentMethod: z.enum(PAYMENT_METHODS, { message: "required" }),
  reference: z.string().trim().max(60, "tooLong").optional(),
});

export type PaymentFormValues = z.infer<typeof paymentSchema>;
