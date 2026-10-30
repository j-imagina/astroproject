"use server";

import {
  createPetType as apiCreatePetType,
  updatePetType as apiUpdatePetType,
  deletePetType as apiDeletePetType,
} from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import { ApiClientError, type ApiErrorCode, type PetType } from "@/lib/auth/types";
import { petTypeSchema, type PetTypeFormValues } from "./validation";

/** Empty on success; `error` is set when the call failed. */
type Failure = { error?: ApiErrorCode };

export type PetTypeResult = Failure & { petType?: PetType };

function apiFailure(err: unknown): Failure {
  if (!(err instanceof ApiClientError)) return { error: "INTERNAL_ERROR" };
  return { error: err.code };
}

function validationFailure(): Failure {
  return { error: "VALIDATION_ERROR" };
}

function petTypeValues(formData: FormData): PetTypeFormValues {
  return {
    name: String(formData.get("name") ?? ""),
    code: String(formData.get("code") ?? ""),
  };
}

export async function createPetTypeAction(condominiumId: string, formData: FormData): Promise<PetTypeResult> {
  const parsed = petTypeSchema.safeParse(petTypeValues(formData));
  if (!parsed.success) return validationFailure();

  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    const petType = await apiCreatePetType(session.accessToken, {
      condominiumId,
      name: parsed.data.name,
      code: parsed.data.code || undefined,
    });
    return { petType };
  } catch (err) {
    return apiFailure(err);
  }
}

export async function updatePetTypeAction(petTypeId: string, formData: FormData): Promise<PetTypeResult> {
  const parsed = petTypeSchema.safeParse(petTypeValues(formData));
  if (!parsed.success) return validationFailure();

  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    // An empty code clears the stored one, so it's sent as null rather than left out.
    const petType = await apiUpdatePetType(session.accessToken, petTypeId, {
      name: parsed.data.name,
      code: parsed.data.code || null,
    });
    return { petType };
  } catch (err) {
    return apiFailure(err);
  }
}

/** Activating or deactivating a type. Inactive types stop being offered for new pets; existing pets keep them. */
export async function setPetTypeActiveAction(petTypeId: string, isActive: boolean): Promise<PetTypeResult> {
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    const petType = await apiUpdatePetType(session.accessToken, petTypeId, { isActive });
    return { petType };
  } catch (err) {
    return apiFailure(err);
  }
}

/** Pets that had this type are not blocked: the database clears their type, so the view warns about that before calling this. */
export async function deletePetTypeAction(petTypeId: string): Promise<Failure> {
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    await apiDeletePetType(session.accessToken, petTypeId);
    return {};
  } catch (err) {
    return apiFailure(err);
  }
}
