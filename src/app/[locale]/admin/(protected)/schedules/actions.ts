"use server";

import {
  createShiftTemplate as apiCreateShiftTemplate,
  updateShiftTemplate as apiUpdateShiftTemplate,
  deleteShiftTemplate as apiDeleteShiftTemplate,
  createGuardAssignment as apiCreateGuardAssignment,
  updateGuardAssignment as apiUpdateGuardAssignment,
  deleteGuardAssignment as apiDeleteGuardAssignment,
} from "@/lib/auth/api";
import type { ZodError } from "zod";
import { getSessionCookie } from "@/lib/auth/session";
import {
  ApiClientError,
  type ApiErrorCode,
  type GuardAssignment,
  type ShiftTemplate,
  type ValidationErrorDetails,
} from "@/lib/auth/types";
import {
  shiftTemplateSchema,
  shiftAssignmentSchema,
  scheduleAssignmentSchema,
  type ShiftTemplateFormValues,
} from "@/lib/schedules/validation";

/** Empty on success; `error` is set when the call failed. */
type Failure = { error?: ApiErrorCode; fields?: string[] };

function validationFailure(zodError: ZodError): Failure {
  return { error: "VALIDATION_ERROR", fields: Object.keys(zodError.flatten().fieldErrors) };
}

function apiFailure(err: unknown): Failure {
  if (!(err instanceof ApiClientError)) return { error: "INTERNAL_ERROR" };

  const fields =
    err.code === "VALIDATION_ERROR"
      ? Object.keys((err.details as ValidationErrorDetails | undefined)?.fieldErrors ?? {})
      : undefined;
  return { error: err.code, fields };
}

function shiftTemplateValues(formData: FormData): ShiftTemplateFormValues {
  return {
    name: String(formData.get("name") ?? ""),
    startTime: String(formData.get("startTime") ?? ""),
    endTime: String(formData.get("endTime") ?? ""),
  };
}

export type ShiftTemplateResult = Failure & { shiftTemplate?: ShiftTemplate };

export async function createShiftTemplateAction(
  condominiumId: string,
  formData: FormData
): Promise<ShiftTemplateResult> {
  const parsed = shiftTemplateSchema.safeParse(shiftTemplateValues(formData));
  if (!parsed.success) return validationFailure(parsed.error);

  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    const shiftTemplate = await apiCreateShiftTemplate(session.accessToken, { condominiumId, ...parsed.data });
    return { shiftTemplate };
  } catch (err) {
    return apiFailure(err);
  }
}

export async function updateShiftTemplateAction(
  shiftTemplateId: string,
  formData: FormData
): Promise<ShiftTemplateResult> {
  const parsed = shiftTemplateSchema.safeParse(shiftTemplateValues(formData));
  if (!parsed.success) return validationFailure(parsed.error);

  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    const shiftTemplate = await apiUpdateShiftTemplate(session.accessToken, shiftTemplateId, parsed.data);
    return { shiftTemplate };
  } catch (err) {
    return apiFailure(err);
  }
}

export type ShiftTemplateDeleteResult = Failure;

/** Refused by the API (409) while any guard assignment still uses the template. */
export async function deleteShiftTemplateAction(shiftTemplateId: string): Promise<ShiftTemplateDeleteResult> {
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    await apiDeleteShiftTemplate(session.accessToken, shiftTemplateId);
    return {};
  } catch (err) {
    return apiFailure(err);
  }
}

export type SeedShiftTemplatesResult = Failure & { shiftTemplates: ShiftTemplate[] };

/** Creates the three starting shifts for a condominium that has none yet. Stops at the first failure and returns what was created. */
export async function seedShiftTemplatesAction(
  condominiumId: string,
  names: { morning: string; afternoon: string; night: string }
): Promise<SeedShiftTemplatesResult> {
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED", shiftTemplates: [] };

  const starting = [
    { name: names.morning, startTime: "06:00", endTime: "14:00" },
    { name: names.afternoon, startTime: "14:00", endTime: "22:00" },
    { name: names.night, startTime: "22:00", endTime: "06:00" },
  ];

  const shiftTemplates: ShiftTemplate[] = [];
  for (const template of starting) {
    try {
      shiftTemplates.push(await apiCreateShiftTemplate(session.accessToken, { condominiumId, ...template }));
    } catch (err) {
      return { ...apiFailure(err), shiftTemplates };
    }
  }

  return { shiftTemplates };
}

export type GuardAssignmentResult = Failure & { assignment?: GuardAssignment };

async function createAssignment(
  guardId: string,
  shiftTemplateId: string,
  startDate: string,
  endDate: string
): Promise<GuardAssignmentResult> {
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    const assignment = await apiCreateGuardAssignment(session.accessToken, {
      guardId,
      shiftTemplateId,
      startsOn: startDate,
      endsOn: endDate,
    });
    return { assignment };
  } catch (err) {
    return apiFailure(err);
  }
}

/** From the schedules page, where the form also picks the guard. */
export async function createScheduleAssignmentAction(formData: FormData): Promise<GuardAssignmentResult> {
  const parsed = scheduleAssignmentSchema.safeParse({
    guardId: formData.get("guardId"),
    shiftTemplateId: formData.get("shiftTemplateId"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
  });
  if (!parsed.success) return validationFailure(parsed.error);

  const { guardId, shiftTemplateId, startDate, endDate } = parsed.data;
  return createAssignment(guardId, shiftTemplateId, startDate, endDate);
}

/** Edits an assignment from the schedules page, where the form also picks the guard. */
export async function updateScheduleAssignmentAction(
  assignmentId: string,
  formData: FormData
): Promise<GuardAssignmentResult> {
  const parsed = scheduleAssignmentSchema.safeParse({
    guardId: formData.get("guardId"),
    shiftTemplateId: formData.get("shiftTemplateId"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
  });
  if (!parsed.success) return validationFailure(parsed.error);

  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  const { guardId, shiftTemplateId, startDate, endDate } = parsed.data;
  try {
    const assignment = await apiUpdateGuardAssignment(session.accessToken, assignmentId, {
      guardId,
      shiftTemplateId,
      startsOn: startDate,
      endsOn: endDate,
    });
    return { assignment };
  } catch (err) {
    return apiFailure(err);
  }
}

/** From a guard's own page, where the guard is already known. */
export async function createGuardAssignmentAction(guardId: string, formData: FormData): Promise<GuardAssignmentResult> {
  const parsed = shiftAssignmentSchema.safeParse({
    shiftTemplateId: formData.get("shiftTemplateId"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
  });
  if (!parsed.success) return validationFailure(parsed.error);

  const { shiftTemplateId, startDate, endDate } = parsed.data;
  return createAssignment(guardId, shiftTemplateId, startDate, endDate);
}

export async function deleteGuardAssignmentAction(assignmentId: string): Promise<Failure> {
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    await apiDeleteGuardAssignment(session.accessToken, assignmentId);
    return {};
  } catch (err) {
    return apiFailure(err);
  }
}
