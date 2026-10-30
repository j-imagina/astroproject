"use server";

import { isAdminSpace } from "@/lib/auth/access";
import {
  updateCondominium as apiUpdateCondominium,
  updateCondominiumSettings as apiUpdateCondominiumSettings,
} from "@/lib/auth/api";
import { getSessionCookie, setActiveSpaceCookie } from "@/lib/auth/session";
import { getActiveSpace } from "@/lib/auth/dal";
import {
  ApiClientError,
  type ApiErrorCode,
  type Condominium,
  type CondominiumSettings,
  CONDOMINIUM_MODULE_KEYS,
} from "@/lib/auth/types";
import { condominiumInfoSchema } from "@/lib/auth/validation";
import { parseCoordinates } from "@/lib/geo/coordinates";

export type UpdateMyCondominiumResult =
  | { error: ApiErrorCode; condominium?: undefined }
  | { error?: undefined; condominium: Condominium };

/**
 * The condominium admin editing their own condominium's name, location and
 * area. The target is always the active space's condominium — never an id
 * sent by the client — so an admin can only ever edit the one they're in.
 */
export async function updateMyCondominiumAction(formData: FormData): Promise<UpdateMyCondominiumResult> {
  const activeSpace = await getActiveSpace();
  if (!isAdminSpace(activeSpace)) {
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
    const condominium = await apiUpdateCondominium(session.accessToken, activeSpace.condominiumId, {
      name: parsed.data.name,
      location: parsed.data.location,
      areaM2: parsed.data.areaM2,
      ...parseCoordinates(formData),
    });

    // The topbar/sidebar show the active space's label — keep it in sync with the new name.
    if (condominium.name !== activeSpace.label) {
      await setActiveSpaceCookie({ ...activeSpace, label: condominium.name });
    }

    return { condominium };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}

export type UpdateMyCondominiumSettingsResult = { error?: ApiErrorCode; settings?: CondominiumSettings };

/** Turns the active condominium's optional modules on/off. */
export async function updateMyCondominiumSettingsAction(
  updates: Partial<Record<(typeof CONDOMINIUM_MODULE_KEYS)[number], boolean>>
): Promise<UpdateMyCondominiumSettingsResult> {
  const activeSpace = await getActiveSpace();
  if (!isAdminSpace(activeSpace)) {
    return { error: "FORBIDDEN" };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  const patch = Object.fromEntries(
    Object.entries(updates).filter(([ key ]) => (CONDOMINIUM_MODULE_KEYS as readonly string[]).includes(key))
  );

  try {
    const settings = await apiUpdateCondominiumSettings(session.accessToken, activeSpace.condominiumId, patch);
    return { settings };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}

export type UpdateMyDisplaySettingsResult = { error?: ApiErrorCode; settings?: CondominiumSettings };

/** Clock format and the condominium language. Same rules as the module toggles: the active condominium only, admins only. */
export async function updateMyDisplaySettingsAction(updates: {
  formatClock?: 12 | 24;
  language?: string;
}): Promise<UpdateMyDisplaySettingsResult> {
  const activeSpace = await getActiveSpace();
  if (!isAdminSpace(activeSpace)) {
    return { error: "FORBIDDEN" };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  try {
    const settings = await apiUpdateCondominiumSettings(session.accessToken, activeSpace.condominiumId, updates);
    return { settings };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}
