import { z } from "zod";

export const createParkingSpotSchema = z.object({
  number: z.string({ message: "required" }).min(1, "required"),
  unitId: z.string().optional(),
  areaM2: z
    .string()
    .optional()
    .transform((value) => (value ? Number(value) : undefined)),
});

export type CreateParkingSpotFormValues = z.infer<typeof createParkingSpotSchema>;
