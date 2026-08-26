import { z } from "zod";

export const createTowerSchema = z.object({
  name: z.string().min(1, "required"),
  floorCount: z
    .string()
    .optional()
    .transform((value) => (value ? Number(value) : undefined))
    .refine((value) => value === undefined || (Number.isInteger(value) && value > 0), {
      message: "invalidFloorCount",
    }),
});

export type CreateTowerFormValues = z.infer<typeof createTowerSchema>;

/** `maxFloor` scopes the floor picker to the tower's actual floor count when known. */
export function createUnitSchema(maxFloor?: number) {
  return z.object({
    number: z.string().min(1, "required"),
    floor: z
      .string()
      .min(1, "required")
      .transform((value) => Number(value))
      .refine(
        (value) => Number.isInteger(value) && value >= 1 && (maxFloor === undefined || value <= maxFloor),
        { message: "invalidFloor" }
      ),
    unitTypeId: z.string({ message: "required" }).min(1, "required"),
    areaM2: z
      .string()
      .optional()
      .transform((value) => (value ? Number(value) : undefined))
      .refine((value) => value === undefined || value > 0, { message: "invalidAreaM2" }),
  });
}

export type CreateUnitFormValues = z.infer<ReturnType<typeof createUnitSchema>>;

export const transferOwnershipSchema = z.object({
  documentTypeId: z.string({ message: "required" }).min(1, "required"),
  documentNumber: z.string().min(1, "required"),
});

export type TransferOwnershipFormValues = z.infer<typeof transferOwnershipSchema>;

/**
 * A co-occupant added to an already-existing resident contract — unlike the
 * primary resident (a stub profile the person fills in themselves on claim),
 * this one may never log in on their own (e.g. a minor), so their real name
 * is captured up front.
 */
export const addResidentOccupantSchema = z.object({
  firstName: z.string({ message: "required" }).min(1, "required"),
  lastName: z.string({ message: "required" }).min(1, "required"),
  documentTypeId: z.string({ message: "required" }).min(1, "required"),
  documentNumber: z.string().min(1, "required"),
  phone: z.string().optional(),
  email: z.string().email("invalidEmail").optional().or(z.literal("")),
  isMinor: z.boolean().optional(),
});

export type AddResidentOccupantFormValues = z.infer<typeof addResidentOccupantSchema>;
