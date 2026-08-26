import { z } from "zod";

export const createVehicleSchema = z.object({
  licensePlate: z.string({ message: "required" }).min(1, "required"),
  parkingSpotId: z.string().optional(),
  responsiblePersonId: z.string({ message: "required" }).min(1, "required"),
  unitId: z.string().optional(),
});

export type CreateVehicleFormValues = z.infer<typeof createVehicleSchema>;
