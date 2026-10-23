"use server";

import {
  createVehicle as apiCreateVehicle,
  deleteVehicle as apiDeleteVehicle,
  updateVehicle as apiUpdateVehicle,
} from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import { ApiClientError, type ApiErrorCode, type Vehicle, type ValidationErrorDetails } from "@/lib/auth/types";
import { createVehicleSchema } from "./validation";

export type CreateVehicleResult = { error?: ApiErrorCode; vehicle?: Vehicle; fields?: string[] };

/**
 * Vehicles are staff-managed (admin/guard register them, never the
 * resident) — so unlike pets, there's no unit-confinement to enforce
 * here; RLS is the real gate on who's allowed to insert at all.
 */
export async function createVehicleAction(
  condominiumId: string,
  formData: FormData
): Promise<CreateVehicleResult> {
  const parsed = createVehicleSchema.safeParse({
    licensePlate: formData.get("licensePlate"),
    parkingSpotId: formData.get("parkingSpotId") || undefined,
    responsiblePersonId: formData.get("responsiblePersonId"),
    unitId: formData.get("unitId") || undefined,
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const vehicle = await apiCreateVehicle(session.accessToken, { condominiumId, ...parsed.data });
    return { vehicle };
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

export type UpdateVehicleResult = { error?: ApiErrorCode; vehicle?: Vehicle; fields?: string[] };

export async function updateVehicleAction(vehicleId: string, formData: FormData): Promise<UpdateVehicleResult> {
  const parsed = createVehicleSchema.safeParse({
    licensePlate: formData.get("licensePlate"),
    parkingSpotId: formData.get("parkingSpotId") || undefined,
    responsiblePersonId: formData.get("responsiblePersonId"),
    unitId: formData.get("unitId") || undefined,
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const vehicle = await apiUpdateVehicle(session.accessToken, vehicleId, parsed.data);
    return { vehicle };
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

export type DeleteVehicleResult = { error?: ApiErrorCode };

export async function deleteVehicleAction(vehicleId: string): Promise<DeleteVehicleResult> {
  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    await apiDeleteVehicle(session.accessToken, vehicleId);
    return {};
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}
