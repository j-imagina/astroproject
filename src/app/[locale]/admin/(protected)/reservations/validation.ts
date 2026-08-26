import { z } from "zod";

export const createReservationSchema = z.object({
  commonAreaId: z.string({ message: "required" }).min(1, "required"),
  reservationDate: z.string({ message: "required" }).min(1, "required"),
  startTime: z.string({ message: "required" }).min(1, "required"),
  endTime: z.string({ message: "required" }).min(1, "required"),
  // Admin-only fields — optional here so a resident/owner's request (which
  // never renders them) still parses; enforced/ignored per role in actions.ts.
  personId: z.string().optional(),
  status: z.enum([ "reserved", "completed", "cancelled", "no_show" ]).optional(),
  fee: z
    .string()
    .optional()
    .transform((value) => (value ? Number(value) : undefined)),
});

export type CreateReservationFormValues = z.infer<typeof createReservationSchema>;
