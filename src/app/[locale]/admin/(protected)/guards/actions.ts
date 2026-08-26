"use server";

import {
  registerGuard as apiRegisterGuard,
  updateGuard as apiUpdateGuard,
  createGuardShift as apiCreateGuardShift,
  updateGuardShift as apiUpdateGuardShift,
  deleteGuardShift as apiDeleteGuardShift,
} from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import {
  ApiClientError,
  type ApiErrorCode,
  type Guard,
  type GuardShift,
  type ValidationErrorDetails,
} from "@/lib/auth/types";
import { registerGuardSchema, createGuardShiftSchema } from "./validation";

export type RegisterGuardResult = { error?: ApiErrorCode; guardId?: string; fields?: string[] };

export async function registerGuardAction(
  condominiumId: string,
  formData: FormData
): Promise<RegisterGuardResult> {
  const parsed = registerGuardSchema.safeParse({
    documentTypeId: formData.get("documentTypeId"),
    documentNumber: formData.get("documentNumber"),
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    phone: formData.get("phone") || undefined,
    email: formData.get("email") || undefined,
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const { guardId } = await apiRegisterGuard(session.accessToken, {
      condominiumId,
      documentTypeId: parsed.data.documentTypeId,
      documentNumber: parsed.data.documentNumber,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      phone: parsed.data.phone || undefined,
      email: parsed.data.email || undefined,
    });
    return { guardId };
  } catch (err) {
    if (err instanceof ApiClientError) {
      const fields =
        err.code === "VALIDATION_ERROR"
          ? Object.keys((err.details as ValidationErrorDetails | undefined)?.fieldErrors ?? {})
          : undefined;
      return { error: err.code, fields };
    }
    return { error: "INTERNAL_ERROR" };
  }
}

export type UpdateGuardResult = { error?: ApiErrorCode; guard?: Guard };

export async function setGuardActiveAction(guardId: string, isActive: boolean): Promise<UpdateGuardResult> {
  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const guard = await apiUpdateGuard(session.accessToken, guardId, { isActive });
    return { guard };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}

export type CreateGuardShiftResult = { error?: ApiErrorCode; shift?: GuardShift; fields?: string[] };

export async function createGuardShiftAction(
  guardId: string,
  formData: FormData
): Promise<CreateGuardShiftResult> {
  const parsed = createGuardShiftSchema.safeParse({
    shiftType: formData.get("shiftType") || undefined,
    shiftDate: formData.get("shiftDate"),
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const shift = await apiCreateGuardShift(session.accessToken, { guardId, ...parsed.data });
    return { shift };
  } catch (err) {
    if (err instanceof ApiClientError) {
      const fields =
        err.code === "VALIDATION_ERROR"
          ? Object.keys((err.details as ValidationErrorDetails | undefined)?.fieldErrors ?? {})
          : undefined;
      return { error: err.code, fields };
    }
    return { error: "INTERNAL_ERROR" };
  }
}

export type UpdateGuardShiftResult = { error?: ApiErrorCode; shift?: GuardShift; fields?: string[] };

export async function updateGuardShiftAction(
  shiftId: string,
  formData: FormData
): Promise<UpdateGuardShiftResult> {
  const parsed = createGuardShiftSchema.safeParse({
    shiftType: formData.get("shiftType") || undefined,
    shiftDate: formData.get("shiftDate"),
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const shift = await apiUpdateGuardShift(session.accessToken, shiftId, parsed.data);
    return { shift };
  } catch (err) {
    if (err instanceof ApiClientError) {
      const fields =
        err.code === "VALIDATION_ERROR"
          ? Object.keys((err.details as ValidationErrorDetails | undefined)?.fieldErrors ?? {})
          : undefined;
      return { error: err.code, fields };
    }
    return { error: "INTERNAL_ERROR" };
  }
}

export type ToggleShiftDutyResult = { error?: ApiErrorCode; shift?: GuardShift };

/** A guard clocking their OWN shift in/out — RLS (guard_shifts_self_update) is what actually enforces "own shift only". */
export async function toggleGuardShiftDutyAction(
  shiftId: string,
  isOnDuty: boolean
): Promise<ToggleShiftDutyResult> {
  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const shift = await apiUpdateGuardShift(session.accessToken, shiftId, { isOnDuty });
    return { shift };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}

export type DeleteGuardShiftResult = { error?: ApiErrorCode };

export async function deleteGuardShiftAction(shiftId: string): Promise<DeleteGuardShiftResult> {
  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    await apiDeleteGuardShift(session.accessToken, shiftId);
    return {};
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}
