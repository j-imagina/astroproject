import { z } from "zod";

export const shiftTemplateSchema = z.object({
  name: z.string({ message: "required" }).trim().min(1, "required").max(40, "tooLong"),
  startTime: z.string({ message: "required" }).min(1, "required"),
  endTime: z.string({ message: "required" }).min(1, "required"),
});

export type ShiftTemplateFormValues = z.infer<typeof shiftTemplateSchema>;

/** The end date can't come before the start date. Both are "YYYY-MM-DD", so string order matches date order. */
function isValidRange(values: { startDate: string; endDate: string }): boolean {
  return !values.startDate || !values.endDate || values.endDate >= values.startDate;
}

const RANGE_ERROR = { message: "invalidRange", path: [ "endDate" ] };

/** Assignment fields for a guard whose page already fixes who the guard is. */
export const shiftAssignmentSchema = z
  .object({
    shiftTemplateId: z.string({ message: "required" }).min(1, "required"),
    startDate: z.string({ message: "required" }).min(1, "required"),
    endDate: z.string({ message: "required" }).min(1, "required"),
  })
  .refine(isValidRange, RANGE_ERROR);

export type ShiftAssignmentFormValues = z.infer<typeof shiftAssignmentSchema>;

/** The schedules page, where the guard is chosen in the same form. */
export const scheduleAssignmentSchema = z
  .object({
    guardId: z.string({ message: "required" }).min(1, "required"),
    shiftTemplateId: z.string({ message: "required" }).min(1, "required"),
    startDate: z.string({ message: "required" }).min(1, "required"),
    endDate: z.string({ message: "required" }).min(1, "required"),
  })
  .refine(isValidRange, RANGE_ERROR);

export type ScheduleAssignmentFormValues = z.infer<typeof scheduleAssignmentSchema>;
