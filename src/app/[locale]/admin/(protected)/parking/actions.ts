"use server";

import {
  createParkingSpot as apiCreateParkingSpot,
  deleteParkingSpot as apiDeleteParkingSpot,
  updateParkingSpot as apiUpdateParkingSpot,
} from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import { ApiClientError, type ApiErrorCode, type ParkingSpot, type ValidationErrorDetails } from "@/lib/auth/types";
import { createParkingSpotSchema } from "./validation";

export type CreateParkingSpotResult = { error?: ApiErrorCode; parkingSpot?: ParkingSpot; fields?: string[] };

export async function createParkingSpotAction(
  condominiumId: string,
  formData: FormData
): Promise<CreateParkingSpotResult> {
  const parsed = createParkingSpotSchema.safeParse({
    number: formData.get("number"),
    unitId: formData.get("unitId") || undefined,
    areaM2: formData.get("areaM2") || undefined,
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const parkingSpot = await apiCreateParkingSpot(session.accessToken, {
      condominiumId,
      number: parsed.data.number,
      unitId: parsed.data.unitId,
      areaM2: parsed.data.areaM2,
    });
    return { parkingSpot };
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

export type UpdateParkingSpotResult = { error?: ApiErrorCode; parkingSpot?: ParkingSpot; fields?: string[] };

export async function updateParkingSpotAction(
  parkingSpotId: string,
  formData: FormData
): Promise<UpdateParkingSpotResult> {
  const parsed = createParkingSpotSchema.safeParse({
    number: formData.get("number"),
    unitId: formData.get("unitId") || undefined,
    areaM2: formData.get("areaM2") || undefined,
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const parkingSpot = await apiUpdateParkingSpot(session.accessToken, parkingSpotId, {
      number: parsed.data.number,
      unitId: parsed.data.unitId,
      areaM2: parsed.data.areaM2,
    });
    return { parkingSpot };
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

export type DeleteParkingSpotResult = { error?: ApiErrorCode };

export async function deleteParkingSpotAction(parkingSpotId: string): Promise<DeleteParkingSpotResult> {
  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    await apiDeleteParkingSpot(session.accessToken, parkingSpotId);
    return {};
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}
