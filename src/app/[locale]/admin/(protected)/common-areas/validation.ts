import { z } from "zod";

function optionalYesNo() {
  return z
    .enum([ "yes", "no" ])
    .optional()
    .transform((value) => (value === undefined ? undefined : value === "yes"));
}

export const commonAreaSchema = z.object({
  name: z.string({ message: "required" }).min(1, "required"),
  description: z.string().optional(),
  opensAt: z.string().optional(),
  closesAt: z.string().optional(),
  requiresReservation: optionalYesNo(),
  requiresExtraFee: optionalYesNo(),
  reservationFee: z
    .string()
    .optional()
    .transform((value) => (value ? Number(value) : undefined)),
});

export type CommonAreaFormValues = z.infer<typeof commonAreaSchema>;

export const reservationSchema = z.object({
  personId: z.string({ message: "required" }).min(1, "required"),
  reservationDate: z.string({ message: "required" }).min(1, "required"),
  startTime: z.string({ message: "required" }).min(1, "required"),
  endTime: z.string({ message: "required" }).min(1, "required"),
  status: z.enum([ "reserved", "cancelled", "completed", "no_show" ]).optional(),
  fee: z
    .string()
    .optional()
    .transform((value) => (value ? Number(value) : undefined)),
});

export type ReservationFormValues = z.infer<typeof reservationSchema>;
