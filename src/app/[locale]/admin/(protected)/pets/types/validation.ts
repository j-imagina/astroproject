import { z } from "zod";

export const petTypeSchema = z.object({
  name: z.string({ message: "required" }).trim().min(1, "required").max(40, "nameTooLong"),
  code: z.string().trim().max(20, "codeTooLong"),
});

export type PetTypeFormValues = z.infer<typeof petTypeSchema>;
