"use server";

import {
  createCommonArea as apiCreateCommonArea,
  updateCommonArea as apiUpdateCommonArea,
  createReservation as apiCreateReservation,
  updateReservation as apiUpdateReservation,
} from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import {
  ApiClientError,
  type ApiErrorCode,
  type CommonArea,
  type CommonAreaReservation,
  type ValidationErrorDetails,
} from "@/lib/auth/types";
import { commonAreaSchema, reservationSchema } from "./validation";

export type CommonAreaResult = { error?: ApiErrorCode; area?: CommonArea; fields?: string[] };

export async function createCommonAreaAction(
  condominiumId: string,
  formData: FormData
): Promise<CommonAreaResult> {
  const parsed = commonAreaSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    opensAt: formData.get("opensAt") || undefined,
    closesAt: formData.get("closesAt") || undefined,
    requiresReservation: formData.get("requiresReservation") || undefined,
    requiresExtraFee: formData.get("requiresExtraFee") || undefined,
    reservationFee: formData.get("reservationFee") || undefined,
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const area = await apiCreateCommonArea(session.accessToken, { condominiumId, ...parsed.data });
    return { area };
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

export async function updateCommonAreaAction(
  commonAreaId: string,
  formData: FormData
): Promise<CommonAreaResult> {
  const parsed = commonAreaSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    opensAt: formData.get("opensAt") || undefined,
    closesAt: formData.get("closesAt") || undefined,
    requiresReservation: formData.get("requiresReservation") || undefined,
    requiresExtraFee: formData.get("requiresExtraFee") || undefined,
    reservationFee: formData.get("reservationFee") || undefined,
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const area = await apiUpdateCommonArea(session.accessToken, commonAreaId, parsed.data);
    return { area };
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

export type ReservationResult = { error?: ApiErrorCode; reservation?: CommonAreaReservation; fields?: string[] };

export async function createReservationAction(
  commonAreaId: string,
  formData: FormData
): Promise<ReservationResult> {
  const parsed = reservationSchema.safeParse({
    personId: formData.get("personId"),
    reservationDate: formData.get("reservationDate"),
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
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

  try {
    const reservation = await apiCreateReservation(session.accessToken, { commonAreaId, ...parsed.data });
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

export async function updateReservationAction(
  reservationId: string,
  formData: FormData
): Promise<ReservationResult> {
  const parsed = reservationSchema.safeParse({
    personId: formData.get("personId"),
    reservationDate: formData.get("reservationDate"),
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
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

  try {
    const reservation = await apiUpdateReservation(session.accessToken, reservationId, parsed.data);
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
