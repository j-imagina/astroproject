"use server";

import {
  registerOwner as apiRegisterOwner,
  registerResident as apiRegisterResident,
  createPet as apiCreatePet,
  deletePet as apiDeletePet,
  updatePerson as apiUpdatePerson,
  deleteProfileImage as apiDeleteProfileImage,
  getProfileImageUrl as apiGetProfileImageUrl,
  uploadProfileImage as apiUploadProfileImage,
} from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import { getCurrentUser } from "@/lib/auth/dal";
import {
  ApiClientError,
  type ApiErrorCode,
  type Pet,
  type Person,
  type ValidationErrorDetails,
} from "@/lib/auth/types";
import { createPersonSchema, addPetSchema, editPersonSchema, profileSchema } from "./validation";

export type CreatePersonResult = { error?: ApiErrorCode; fields?: string[] };

export async function createPersonAction(formData: FormData): Promise<CreatePersonResult> {
  const parsed = createPersonSchema.safeParse({
    role: formData.get("role"),
    unitId: formData.get("unitId"),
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

  const { role, unitId, documentTypeId, documentNumber } = parsed.data;

  // firstName/lastName are required (min length 1) by the backend's Zod
  // schema, so an empty string isn't accepted even though the underlying
  // column would allow it — a placeholder satisfies validation, and the
  // person overwrites it with their real name when they claim this
  // profile on first login (fn_claim_person_profile).
  const stubIdentity = { firstName: "Pendiente", lastName: `Registro ${documentNumber}` };

  try {
    if (role === "owner") {
      await apiRegisterOwner(session.accessToken, {
        unitId,
        documentTypeId,
        documentNumber,
        ...stubIdentity,
      });
    } else {
      await apiRegisterResident(session.accessToken, {
        unitId,
        documentTypeId,
        documentNumber,
        ...stubIdentity,
      });
    }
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

export type UpdatePersonResult = { error?: ApiErrorCode; person?: Person; fields?: string[] };

export async function updatePersonAction(personId: string, formData: FormData): Promise<UpdatePersonResult> {
  const parsed = editPersonSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    documentTypeId: formData.get("documentTypeId"),
    documentNumber: formData.get("documentNumber"),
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
    const person = await apiUpdatePerson(session.accessToken, personId, {
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      documentTypeId: parsed.data.documentTypeId,
      documentNumber: parsed.data.documentNumber,
      phone: parsed.data.phone || undefined,
      email: parsed.data.email || undefined,
    });
    return { person };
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

export async function updateMyProfileAction(formData: FormData): Promise<UpdatePersonResult> {
  const parsed = profileSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    phoneCode: formData.get("phoneCode") ?? "",
    phoneNumber: formData.get("phoneNumber") ?? "",
    email: formData.get("email") ?? "",
  });
  if (!parsed.success) return { error: "VALIDATION_ERROR", fields: Object.keys(parsed.error.flatten().fieldErrors) };
  const phone = parsed.data.phoneNumber
    ? `+${parsed.data.phoneCode} ${parsed.data.phoneNumber.replace(/[^\d\s().-]/g, "").trim()}`.trim()
    : "";

  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };
  const user = await getCurrentUser();
  if (!user?.person) return { error: "NOT_FOUND" };

  try {
    const person = await apiUpdatePerson(session.accessToken, user.person.id, {
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      phone: phone || undefined,
      email: parsed.data.email || undefined,
    });
    return { person };
  } catch (err) {
    if (err instanceof ApiClientError) {
      const fields = err.code === "VALIDATION_ERROR"
        ? Object.keys((err.details as ValidationErrorDetails | undefined)?.fieldErrors ?? {})
        : undefined;
      return { error: err.code, fields };
    }
    return { error: "INTERNAL_ERROR" };
  }
}

async function myProfilePersonId(): Promise<{ personId: string; accessToken: string } | { error: ApiErrorCode }> {
  const [ session, user ] = await Promise.all([ getSessionCookie(), getCurrentUser() ]);
  if (!session) return { error: "UNAUTHORIZED" };
  if (!user?.person) return { error: "NOT_FOUND" };
  return { personId: user.person.id, accessToken: session.accessToken };
}

export async function uploadMyProfileImageAction(formData: FormData): Promise<{ error?: ApiErrorCode }> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "FILE_REQUIRED" };
  if (![ "image/jpeg", "image/png", "image/webp" ].includes(file.type)) return { error: "FILE_TYPE_NOT_ALLOWED" };
  const access = await myProfilePersonId();
  if ("error" in access) return { error: access.error };
  try {
    await apiUploadProfileImage(access.accessToken, access.personId, file);
    return {};
  } catch (err) {
    return { error: err instanceof ApiClientError ? err.code : "INTERNAL_ERROR" };
  }
}

export async function deleteMyProfileImageAction(): Promise<{ error?: ApiErrorCode }> {
  const access = await myProfilePersonId();
  if ("error" in access) return { error: access.error };
  try {
    await apiDeleteProfileImage(access.accessToken, access.personId);
    return {};
  } catch (err) {
    return { error: err instanceof ApiClientError ? err.code : "INTERNAL_ERROR" };
  }
}

export async function getMyProfileImageUrlAction(): Promise<{ url?: string; error?: ApiErrorCode }> {
  const access = await myProfilePersonId();
  if ("error" in access) return { error: access.error };
  try {
    return { url: (await apiGetProfileImageUrl(access.accessToken, access.personId)).url };
  } catch (err) {
    return { error: err instanceof ApiClientError ? err.code : "INTERNAL_ERROR" };
  }
}

export type AddPetResult = { error?: ApiErrorCode; pet?: Pet; fields?: string[] };

export async function addPetAction(
  responsiblePersonId: string,
  formData: FormData
): Promise<AddPetResult> {
  const parsed = addPetSchema.safeParse({
    name: formData.get("name"),
    petTypeId: formData.get("petTypeId") || undefined,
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
    const pet = await apiCreatePet(session.accessToken, {
      name: parsed.data.name,
      petTypeId: parsed.data.petTypeId,
      responsiblePersonId,
      unitId: parsed.data.unitId,
    });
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
