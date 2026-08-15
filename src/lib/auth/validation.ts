import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().min(1, "required").email("invalidEmail"),
  password: z.string().min(1, "required").min(8, "passwordTooShort"),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
