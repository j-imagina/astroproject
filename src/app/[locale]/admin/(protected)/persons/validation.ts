import { z } from "zod";

/**
 * The admin only provisions a stub profile — role, unit (skipped for guards,
 * who are condominium-scoped, not unit-scoped), document. Name, phone, and
 * the real login email are entered by the person themselves on first login
 * via fn_claim_person_profile — an email the admin might type here would
 * only ever be unverified contact metadata, not their identity.
 */
export const createPersonSchema = z
  .object({
    role: z.enum([ "resident", "owner", "guard" ], { message: "required" }),
    unitId: z.string().optional(),
    documentTypeId: z.string({ message: "required" }).min(1, "required"),
    documentNumber: z.string().min(1, "required"),
  })
  .refine((values) => values.role === "guard" || Boolean(values.unitId), {
    message: "required",
    path: [ "unitId" ],
  });

export type CreatePersonFormValues = z.infer<typeof createPersonSchema>;
