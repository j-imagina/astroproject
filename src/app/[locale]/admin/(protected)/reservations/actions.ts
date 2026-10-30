"use server";

import { isAdminSpace } from "@/lib/auth/access";
import {
  createReservation as apiCreateReservation,
  getCommonAreaAvailability as apiGetCommonAreaAvailability,
} from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import { getActiveSpace, getCurrentUser } from "@/lib/auth/dal";
import {
  ApiClientError,
  type ApiErrorCode,
  type AvailabilitySlot,
  type CommonAreaReservation,
  type ValidationErrorDetails,
} from "@/lib/auth/types";
import { createReservationSchema } from "./validation";

export type CreateReservationResult = { error?: ApiErrorCode; reservation?: CommonAreaReservation; fields?: string[] };

/**
 * A resident/owner always books for themselves — personId/status/fee are
 * never taken from the client for that role, only ever derived from the
 * session (personId) or left to the backend's own defaults (status/fee).
 * Admin can set all three explicitly, matching their broader access.
 */
export async function createReservationAction(formData: FormData): Promise<CreateReservationResult> {
  const parsed = createReservationSchema.safeParse({
    commonAreaId: formData.get("commonAreaId"),
    reservationDate: formData.get("reservationDate"),
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
    personId: formData.get("personId") || undefined,
    status: formData.get("status") || undefined,
    fee: formData.get("fee") || undefined,
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  const [ activeSpace, user ] = await Promise.all([ getActiveSpace(), getCurrentUser() ]);
  if (!activeSpace) {
    return { error: "UNAUTHORIZED" };
  }

  const isAdmin = isAdminSpace(activeSpace);
  const personId = isAdmin ? parsed.data.personId : user?.person?.id;

  if (!personId) {
    return { error: "FORBIDDEN", fields: isAdmin ? [ "personId" ] : undefined };
  }

  try {
    const reservation = await apiCreateReservation(session.accessToken, {
      commonAreaId: parsed.data.commonAreaId,
      personId,
      reservationDate: parsed.data.reservationDate,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      status: isAdmin ? parsed.data.status : undefined,
      fee: isAdmin ? parsed.data.fee : undefined,
    });
    return { reservation };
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

export type AvailabilityResult = { error?: ApiErrorCode; slots?: AvailabilitySlot[] };

export async function getAvailabilityAction(commonAreaId: string, date: string): Promise<AvailabilityResult> {
  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const slots = await apiGetCommonAreaAvailability(session.accessToken, commonAreaId, date);
    return { slots };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}
