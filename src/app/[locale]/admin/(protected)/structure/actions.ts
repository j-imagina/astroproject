"use server";

import {
  createTower as apiCreateTower,
  createUnit as apiCreateUnit,
  updateUnit as apiUpdateUnit,
  listUnits as apiListUnits,
  updateTower as apiUpdateTower,
  closeOwnerUnit as apiCloseOwnerUnit,
  registerOwner as apiRegisterOwner,
  addResidentContractOccupant as apiAddResidentContractOccupant,
  setUnitLabelIds as apiSetUnitLabelIds,
} from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import {
  ApiClientError,
  type ApiErrorCode,
  type Tower,
  type Unit,
  type ValidationErrorDetails,
} from "@/lib/auth/types";
import {
  createTowerSchema,
  createUnitSchema,
  transferOwnershipSchema,
  addResidentOccupantSchema,
} from "./validation";

export type CreateTowerResult =
  | { error: ApiErrorCode; errorCode?: string; tower?: undefined }
  | { error?: undefined; tower: Tower };

export type UpdateTowerResult =
  | { error: ApiErrorCode; errorCode?: string; tower?: undefined }
  | { error?: undefined; tower: Tower };

export async function createTowerAction(
  condominiumId: string,
  formData: FormData
): Promise<CreateTowerResult> {
  const parsed = createTowerSchema.safeParse({
    name: formData.get("name"),
    floorCount: formData.get("floorCount"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR" };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const tower = await apiCreateTower(session.accessToken, {
      condominiumId,
      name: parsed.data.name,
      floorCount: parsed.data.floorCount,
    });
    return { tower };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code, errorCode: err instanceof ApiClientError ? err.rawCode : undefined };
  }
}

export async function updateTowerAction(
  towerId: string,
  formData: FormData
): Promise<UpdateTowerResult> {
  const parsed = createTowerSchema.safeParse({
    name: formData.get("name"),
    floorCount: formData.get("floorCount"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR" };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const tower = await apiUpdateTower(session.accessToken, towerId, {
      name: parsed.data.name,
      floorCount: parsed.data.floorCount,
    });
    return { tower };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code, errorCode: err instanceof ApiClientError ? err.rawCode : undefined };
  }
}

export async function fetchUnitsForTowerAction(towerId: string): Promise<Unit[]> {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListUnits(session.accessToken, towerId);
  } catch {
    return [];
  }
}

export async function setUnitLabelsAction(unitId: string, labelIds: string[]): Promise<{ error?: ApiErrorCode }> {
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };
  try {
    await apiSetUnitLabelIds(session.accessToken, unitId, labelIds);
    return {};
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}

export type CreateUnitResult =
  | { error: ApiErrorCode; errorCode?: string; unit?: undefined }
  | { error?: undefined; unit: Unit };

export async function createUnitAction(
  towerId: string,
  maxFloor: number | undefined,
  formData: FormData
): Promise<CreateUnitResult> {
  const parsed = createUnitSchema(maxFloor).safeParse({
    number: formData.get("number"),
    floor: formData.get("floor"),
    unitTypeId: formData.get("unitTypeId"),
    areaM2: formData.get("areaM2") ?? undefined,
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR" };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const unit = await apiCreateUnit(session.accessToken, {
      towerId,
      number: parsed.data.number,
      floor: parsed.data.floor,
      unitTypeId: parsed.data.unitTypeId,
      areaM2: parsed.data.areaM2,
    });
    return { unit };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code, errorCode: err instanceof ApiClientError ? err.rawCode : undefined };
  }
}

export type UpdateUnitResult =
  | { error: ApiErrorCode; errorCode?: string; unit?: undefined }
  | { error?: undefined; unit: Unit };

export async function updateUnitAction(
  unitId: string,
  maxFloor: number | undefined,
  formData: FormData
): Promise<UpdateUnitResult> {
  const parsed = createUnitSchema(maxFloor).safeParse({
    number: formData.get("number"),
    floor: formData.get("floor"),
    unitTypeId: formData.get("unitTypeId"),
    areaM2: formData.get("areaM2") ?? undefined,
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR" };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const unit = await apiUpdateUnit(session.accessToken, unitId, {
      number: parsed.data.number,
      floor: parsed.data.floor,
      unitTypeId: parsed.data.unitTypeId,
      areaM2: parsed.data.areaM2,
    });
    return { unit };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code, errorCode: err instanceof ApiClientError ? err.rawCode : undefined };
  }
}

export type TransferOwnershipResult = { error?: ApiErrorCode; fields?: string[] };

/**
 * A real-to-real ownership transfer: closes the current owner's owner_units
 * row (sold_on = today), then registers the new owner. The backend won't
 * chain these automatically — only the FIRST sale (still owned by the
 * per-condominium placeholder) auto-closes; a resale between two real
 * owners must close the old row explicitly first, by design.
 */
export async function transferOwnershipAction(
  unitId: string,
  currentOwnerUnitId: string,
  formData: FormData
): Promise<TransferOwnershipResult> {
  const parsed = transferOwnershipSchema.safeParse({
    documentTypeId: formData.get("documentTypeId"),
    documentNumber: formData.get("documentNumber"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  const { documentTypeId, documentNumber } = parsed.data;

  try {
    await apiCloseOwnerUnit(session.accessToken, currentOwnerUnitId, new Date().toISOString().slice(0, 10));

    // firstName/lastName are required by the backend's Zod layer; the new
    // owner replaces this placeholder with their real name on first login.
    await apiRegisterOwner(session.accessToken, {
      unitId,
      documentTypeId,
      documentNumber,
      firstName: "Pendiente",
      lastName: `Registro ${documentNumber}`,
    });

    return {};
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

export type AddResidentOccupantResult = {
  error?: ApiErrorCode;
  fields?: string[];
  occupantId?: string;
};

/** Adds another occupant (e.g. a family member) to an already-existing resident contract, without opening a new one. */
export async function addResidentOccupantAction(
  residentContractId: string,
  formData: FormData
): Promise<AddResidentOccupantResult> {
  const parsed = addResidentOccupantSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    documentTypeId: formData.get("documentTypeId"),
    documentNumber: formData.get("documentNumber"),
    phone: formData.get("phone") || undefined,
    email: formData.get("email") || undefined,
    isMinor: formData.get("isMinor") === "true",
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const { occupantId } = await apiAddResidentContractOccupant(session.accessToken, {
      residentContractId,
      documentTypeId: parsed.data.documentTypeId,
      documentNumber: parsed.data.documentNumber,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      phone: parsed.data.phone || undefined,
      email: parsed.data.email || undefined,
      isMinor: parsed.data.isMinor,
    });
    return { occupantId };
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
