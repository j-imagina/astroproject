"use server";

import {
  registerOwner as apiRegisterOwner,
  registerResident as apiRegisterResident,
  registerGuard as apiRegisterGuard,
} from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import {
  ApiClientError,
  type ApiErrorCode,
  type ValidationErrorDetails,
} from "@/lib/auth/types";
import { createPersonSchema } from "./validation";

export type CreatePersonResult = { error?: ApiErrorCode; fields?: string[] };

export async function createPersonAction(
  condominiumId: string,
  formData: FormData
): Promise<CreatePersonResult> {
  const parsed = createPersonSchema.safeParse({
    role: formData.get("role"),
    unitId: formData.get("unitId") || undefined,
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
        unitId: unitId!,
        documentTypeId,
        documentNumber,
        ...stubIdentity,
      });
    } else if (role === "resident") {
      await apiRegisterResident(session.accessToken, {
        unitId: unitId!,
        documentTypeId,
        documentNumber,
        ...stubIdentity,
      });
    } else {
      await apiRegisterGuard(session.accessToken, {
        condominiumId,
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
