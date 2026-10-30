"use server";

import {
  createCondominium as apiCreateCondominium,
  updateCondominium as apiUpdateCondominium,
  updateCondominiumSettings as apiUpdateCondominiumSettings,
} from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import { parseCoordinates } from "@/lib/geo/coordinates";
import { canAccessPlatform, getCurrentUser } from "@/lib/auth/dal";
import {
  ApiClientError,
  type ApiErrorCode,
  type Condominium,
  type CondominiumSettings,
  CONDOMINIUM_MODULE_KEYS,
} from "@/lib/auth/types";
import { condominiumInfoSchema, createCondominiumSchema } from "@/lib/auth/validation";

export type CreateCondominiumResult = { error?: ApiErrorCode } | undefined;

/**
 * A super_admin adding another condominium to the platform, from
 * /admin/condominiums — unlike createCondominiumAction (the founding-admin
 * onboarding flow), this never touches the active space cookie: the caller
 * stays on the platform space they're already in.
 */
export async function createCondominiumForPlatformAction(
  formData: FormData
): Promise<CreateCondominiumResult> {
  if (!(await canAccessPlatform())) {
    return { error: "FORBIDDEN" };
  }

  const parsed = createCondominiumSchema.safeParse({
    name: formData.get("name"),
    location: formData.get("location"),
    countryId: formData.get("countryId"),
    areaM2: formData.get("areaM2"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR" };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  const user = await getCurrentUser();
  if (!user?.person) {
    return { error: "UNAUTHORIZED" };
  }

  const disabledModules = CONDOMINIUM_MODULE_KEYS.filter((key) => formData.get(key) === "false");

  try {
    const { condominiumId } = await apiCreateCondominium(session.accessToken, {
      countryId: parsed.data.countryId,
      createdBy: user.person.id,
      name: parsed.data.name,
      location: parsed.data.location,
      areaM2: parsed.data.areaM2,
      ...parseCoordinates(formData),
    });

    if (disabledModules.length > 0) {
      const settingsPatch = Object.fromEntries(disabledModules.map((key) => [ key, false ]));
      await apiUpdateCondominiumSettings(session.accessToken, condominiumId, settingsPatch);
    }
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}

export type UpdateCondominiumResult =
  | { error: ApiErrorCode; condominium?: undefined }
  | { error?: undefined; condominium: Condominium };

/** Edits a condominium's name, location, area and active flag — super_admin only, like the rest of this page. */
export async function updateCondominiumAction(
  condominiumId: string,
  formData: FormData
): Promise<UpdateCondominiumResult> {
  if (!(await canAccessPlatform())) {
    return { error: "FORBIDDEN" };
  }

  const parsed = condominiumInfoSchema.safeParse({
    name: formData.get("name"),
    location: formData.get("location"),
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
    const condominium = await apiUpdateCondominium(session.accessToken, condominiumId, {
      name: parsed.data.name,
      location: parsed.data.location,
      areaM2: parsed.data.areaM2,
      isActive: formData.get("isActive") !== "false",
      ...parseCoordinates(formData),
    });
    return { condominium };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}

export type UpdateCondominiumSettingsResult = { error?: ApiErrorCode; settings?: CondominiumSettings };

/** Toggles a condominium's optional modules on/off — only super_admin reaches this UI, gated the same way as the rest of the platform pages. */
export async function updateCondominiumSettingsAction(
  condominiumId: string,
  updates: Partial<Record<(typeof CONDOMINIUM_MODULE_KEYS)[number], boolean>>
): Promise<UpdateCondominiumSettingsResult> {
  if (!(await canAccessPlatform())) {
    return { error: "FORBIDDEN" };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const settings = await apiUpdateCondominiumSettings(session.accessToken, condominiumId, updates);
    return { settings };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}
