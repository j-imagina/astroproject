import { z } from "zod";

/**
 * The admin only provisions a stub profile — role, unit, document. Name,
 * phone, and the real login email are entered by the person themselves on
 * first login via fn_claim_person_profile — an email the admin might type
 * here would only ever be unverified contact metadata, not their identity.
 * Guards aren't provisioned here — they're condominium-scoped, not
 * unit-scoped, and get their full info (not just a document stub) from
 * the dedicated Guards section (see guards/validation.ts).
 */
export const createPersonSchema = z.object({
  role: z.enum([ "resident", "owner" ], { message: "required" }),
  unitId: z.string({ message: "required" }).min(1, "required"),
  documentTypeId: z.string({ message: "required" }).min(1, "required"),
  documentNumber: z.string().min(1, "required"),
});

export type CreatePersonFormValues = z.infer<typeof createPersonSchema>;

/**
 * Editing the stub profile's own fields (unlike creation, this isn't
 * role/unit-specific) — name, document, and contact info an admin might
 * correct after the fact. The person still overwrites firstName/lastName/
 * email themselves on claim, this just fixes admin-entered typos.
 */
export const editPersonSchema = z.object({
  firstName: z.string({ message: "required" }).min(1, "required"),
  lastName: z.string({ message: "required" }).min(1, "required"),
  documentTypeId: z.string({ message: "required" }).min(1, "required"),
  documentNumber: z.string().min(1, "required"),
  phone: z.string().optional(),
  email: z.string().email("invalidEmail").optional().or(z.literal("")),
});

export type EditPersonFormValues = z.infer<typeof editPersonSchema>;

export const profileSchema = z.object({
  firstName: z.string().trim().min(1, "required").max(100, "tooLong"),
  lastName: z.string().trim().min(1, "required").max(100, "tooLong"),
  phoneCode: z.string().trim().regex(/^\d{1,4}$/, "required").optional().or(z.literal("")),
  phoneNumber: z.string().trim().max(30, "tooLong").optional().or(z.literal("")),
  email: z.string().trim().email("invalidEmail").max(255, "tooLong").optional().or(z.literal("")),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;

export const addPetSchema = z.object({
  name: z.string({ message: "required" }).min(1, "required"),
  petTypeId: z.string().optional(),
  unitId: z.string().optional(),
});

export type AddPetFormValues = z.infer<typeof addPetSchema>;
