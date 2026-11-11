import { z } from "zod";

/** A transfer the resident reports. The amount can't exceed the invoice balance; the API checks that. */
export const paymentReportSchema = z.object({
  amount: z
    .string({ message: "required" })
    .trim()
    .min(1, "required")
    .refine((value) => /^\d+(\.\d{1,2})?$/.test(value) && Number(value) > 0, "invalidAmount"),
  reference: z.string({ message: "required" }).trim().min(1, "required").max(120, "tooLong"),
  paymentMethod: z.enum([ "", "cash", "bank_transfer", "card", "pse" ]).optional(),
});

export type PaymentReportFormValues = z.infer<typeof paymentReportSchema>;
