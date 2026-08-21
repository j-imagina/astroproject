import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().min(1, "required").email("invalidEmail"),
  password: z.string().min(1, "required").min(8, "passwordTooShort"),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    firstName: z.string().min(1, "required"),
    lastName: z.string().min(1, "required"),
    documentTypeId: z
      .string({ error: "required" })
      .min(1, "required")
      .uuid("invalidDocumentType"),
    documentNumber: z.string().min(1, "required"),
    email: z.string().min(1, "required").email("invalidEmail"),
    password: z.string().min(1, "required").min(8, "passwordTooShort"),
    confirmPassword: z.string().min(1, "required"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "passwordsDontMatch",
    path: [ "confirmPassword" ],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

/** Step 1 of the register form's two-part animated layout — identity fields only. */
export const registerIdentitySchema = z.object({
  firstName: z.string().min(1, "required"),
  lastName: z.string().min(1, "required"),
  documentTypeId: z
    .string({ error: "required" })
    .min(1, "required")
    .uuid("invalidDocumentType"),
  documentNumber: z.string().min(1, "required"),
});

export type RegisterIdentityFormValues = z.infer<typeof registerIdentitySchema>;

/** Step 2 — account fields, submitted together with the step 1 values already collected. */
export const registerAccountSchema = z
  .object({
    email: z.string().min(1, "required").email("invalidEmail"),
    password: z.string().min(1, "required").min(8, "passwordTooShort"),
    confirmPassword: z.string().min(1, "required"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "passwordsDontMatch",
    path: [ "confirmPassword" ],
  });

export type RegisterAccountFormValues = z.infer<typeof registerAccountSchema>;

/** Step 1 of the "claim your profile" flow — just enough to run the claimable check. */
export const checkClaimableSchema = z.object({
  documentTypeId: z
    .string({ error: "required" })
    .min(1, "required")
    .uuid("invalidDocumentType"),
  documentNumber: z.string().min(1, "required"),
});

export type CheckClaimableFormValues = z.infer<typeof checkClaimableSchema>;

/** Step 2 — revealed only once the document is confirmed claimable. */
export const claimProfileSchema = z
  .object({
    firstName: z.string().min(1, "required"),
    lastName: z.string().min(1, "required"),
    phone: z.string().optional(),
    email: z.string().min(1, "required").email("invalidEmail"),
    password: z.string().min(1, "required").min(8, "passwordTooShort"),
    confirmPassword: z.string().min(1, "required"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "passwordsDontMatch",
    path: [ "confirmPassword" ],
  });

export type ClaimProfileFormValues = z.infer<typeof claimProfileSchema>;

export const createCondominiumSchema = z.object({
  name: z.string().min(1, "required"),
  location: z.string().min(1, "required"),
  areaM2: z
    .string()
    .optional()
    .transform((value) => (value ? Number(value) : undefined))
    .refine((value) => value === undefined || value > 0, { message: "invalidAreaM2" }),
});

export type CreateCondominiumFormValues = z.infer<typeof createCondominiumSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().min(1, "required").email("invalidEmail"),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z.string().min(1, "required").min(8, "passwordTooShort"),
    confirmPassword: z.string().min(1, "required"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "passwordsDontMatch",
    path: [ "confirmPassword" ],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
