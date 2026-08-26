import { z } from "zod";

export const registerGuardSchema = z.object({
  documentTypeId: z.string({ message: "required" }).min(1, "required"),
  documentNumber: z.string().min(1, "required"),
  firstName: z.string({ message: "required" }).min(1, "required"),
  lastName: z.string({ message: "required" }).min(1, "required"),
  phone: z.string().optional(),
  email: z.string().email("invalidEmail").optional().or(z.literal("")),
});

export type RegisterGuardFormValues = z.infer<typeof registerGuardSchema>;

export const createGuardShiftSchema = z.object({
  shiftType: z.enum([ "day", "night", "mixed" ]).optional(),
  shiftDate: z.string({ message: "required" }).min(1, "required"),
  startTime: z.string({ message: "required" }).min(1, "required"),
  endTime: z.string({ message: "required" }).min(1, "required"),
});

export type CreateGuardShiftFormValues = z.infer<typeof createGuardShiftSchema>;
