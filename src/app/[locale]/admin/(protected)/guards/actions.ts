"use server";

import {
  registerGuard as apiRegisterGuard,
  updateGuard as apiUpdateGuard,
  createGuardClockEvent as apiCreateGuardClockEvent,
} from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import {
  ApiClientError,
  type ApiErrorCode,
  type Guard,
  type GuardClockEvent,
  type GuardClockEventType,
  type ValidationErrorDetails,
} from "@/lib/auth/types";
import { registerGuardSchema } from "./validation";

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

export type ClockEventResult = { error?: ApiErrorCode; event?: GuardClockEvent };

/**
 * Records a clock-in or clock-out now. The API refuses a clock-in while the
 * guard is already on duty and a clock-out while off duty (409), so the
 * caller's view of the current state can be stale without causing bad data.
 */
export async function clockGuardAction(
  guardId: string,
  eventType: GuardClockEventType,
  assignmentId?: string
): Promise<ClockEventResult> {
  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const event = await apiCreateGuardClockEvent(session.accessToken, {
      guardId,
      assignmentId,
      eventType,
      occurredAt: new Date().toISOString(),
    });
    return { event };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}
