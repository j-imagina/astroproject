import { z } from "zod";

export const createPetSchema = z.object({
  name: z.string({ message: "required" }).min(1, "required"),
  petTypeId: z.string().optional(),
  responsiblePersonId: z.string({ message: "required" }).min(1, "required"),
  unitId: z.string().optional(),
});

export type CreatePetFormValues = z.infer<typeof createPetSchema>;
