"use server";

import { createPet as apiCreatePet, deletePet as apiDeletePet, updatePet as apiUpdatePet } from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import { getActiveSpace, getPeopleDirectory } from "@/lib/auth/dal";
import { ApiClientError, type ApiErrorCode, type Pet, type ValidationErrorDetails } from "@/lib/auth/types";
import { createPetSchema } from "./validation";

export type CreatePetResult = { error?: ApiErrorCode; pet?: Pet; fields?: string[] };

/**
 * A resident/owner is confined to their own unit — the unit is never taken
 * from the client, and the chosen responsible person must actually belong
 * to that unit (checked against the directory, not just hidden in the UI),
 * so a crafted request can't assign a pet to another unit's person.
 */
export async function createPetAction(formData: FormData): Promise<CreatePetResult> {
  const parsed = createPetSchema.safeParse({
    name: formData.get("name"),
    petTypeId: formData.get("petTypeId") || undefined,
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

  const activeSpace = await getActiveSpace();
  if (!activeSpace) {
    return { error: "UNAUTHORIZED" };
  }

  let input = parsed.data;

  const isUnitScoped = activeSpace.role === "resident" || activeSpace.role === "owner";
  if (isUnitScoped) {
    const lockedUnitId = activeSpace.id;
    const directory = await getPeopleDirectory(activeSpace.condominiumId);
    const unitMemberIds = new Set(
      directory.filter((entry) => entry.unitId === lockedUnitId).map((entry) => entry.personId)
    );

    if (!unitMemberIds.has(input.responsiblePersonId)) {
      return { error: "FORBIDDEN", fields: [ "responsiblePersonId" ] };
    }

    input = { ...input, unitId: lockedUnitId };
  }

  try {
    const pet = await apiCreatePet(session.accessToken, input);
    return { pet };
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

export type UpdatePetResult = { error?: ApiErrorCode; pet?: Pet; fields?: string[] };

export async function updatePetAction(petId: string, formData: FormData): Promise<UpdatePetResult> {
  const parsed = createPetSchema.safeParse({
    name: formData.get("name"),
    petTypeId: formData.get("petTypeId") || undefined,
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

  const activeSpace = await getActiveSpace();
  if (!activeSpace) {
    return { error: "UNAUTHORIZED" };
  }

  let input = parsed.data;

  const isUnitScoped = activeSpace.role === "resident" || activeSpace.role === "owner";
  if (isUnitScoped) {
    const lockedUnitId = activeSpace.id;
    const directory = await getPeopleDirectory(activeSpace.condominiumId);
    const unitMemberIds = new Set(
      directory.filter((entry) => entry.unitId === lockedUnitId).map((entry) => entry.personId)
    );

    if (!unitMemberIds.has(input.responsiblePersonId)) {
      return { error: "FORBIDDEN", fields: [ "responsiblePersonId" ] };
    }

    input = { ...input, unitId: lockedUnitId };
  }

  try {
    const pet = await apiUpdatePet(session.accessToken, petId, input);
    return { pet };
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

export type DeletePetResult = { error?: ApiErrorCode };

export async function deletePetAction(petId: string): Promise<DeletePetResult> {
  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    await apiDeletePet(session.accessToken, petId);
    return {};
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}
