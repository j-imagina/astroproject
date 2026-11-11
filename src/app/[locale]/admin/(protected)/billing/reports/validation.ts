import { z } from "zod";

/** Rejecting a report needs a reason and the new due date. The date can't be in the past. */
export const rejectReportSchema = z.object({
  reason: z.string().trim().min(1, "required").max(1000, "tooLong"),
  newDueDate: z
    .string({ message: "required" })
    .min(1, "required")
    .refine((value) => value >= new Date().toISOString().slice(0, 10), { message: "dateInPast" }),
});

export type RejectReportFormValues = z.infer<typeof rejectReportSchema>;
