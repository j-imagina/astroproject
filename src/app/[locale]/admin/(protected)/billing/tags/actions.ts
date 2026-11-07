"use server";

import {
  createUnitLabel as apiCreateUnitLabel,
  deleteUnitLabel as apiDeleteUnitLabel,
  getUnitLabelIds as apiGetUnitLabelIds,
  setUnitLabelIds as apiSetUnitLabelIds,
  updateUnitLabel as apiUpdateUnitLabel,
} from "@/lib/auth/api";
import { getActiveSpace } from "@/lib/auth/dal";
import { isAdminSpace } from "@/lib/auth/access";
import { getSessionCookie } from "@/lib/auth/session";
import { ApiClientError, type UnitLabel } from "@/lib/auth/types";
import { z } from "zod";

const labelNameSchema = z.object({
  name: z.string().trim().min(1, "required").max(40, "tooLong"),
});

/** Only the condominium's own administrator manages its labels. The API checks again. */
async function authorize(condominiumId: string): Promise<{ accessToken: string } | { error: string }> {
  const activeSpace = await getActiveSpace();
  if (!isAdminSpace(activeSpace) || activeSpace.condominiumId !== condominiumId) return { error: "FORBIDDEN" };

  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };
  return { accessToken: session.accessToken };
}

/** The backend's error code, so the screen can show the matching message. */
function failure(err: unknown): { error: string } {
  return { error: err instanceof ApiClientError ? err.code : "INTERNAL_ERROR" };
}

export type LabelResult = { error?: string; label?: UnitLabel };
export type LabelActionResult = { error?: string };

export async function createLabelAction(condominiumId: string, name: string, color?: string): Promise<LabelResult> {
  const parsed = labelNameSchema.safeParse({ name });
  if (!parsed.success) return { error: "VALIDATION_ERROR" };

  const auth = await authorize(condominiumId);
  if ("error" in auth) return auth;
  try {
    // No color sent: the API picks one at random.
    const label = await apiCreateUnitLabel(auth.accessToken, {
      condominiumId,
      name: parsed.data.name,
      ...(color ? { color } : {}),
    });
    return { label };
  } catch (err) {
    return failure(err);
  }
}

/** `color` undefined leaves the color as it is; null removes it. */
export async function renameLabelAction(
  condominiumId: string,
  labelId: string,
  name: string,
  color?: string | null
): Promise<LabelResult> {
  const parsed = labelNameSchema.safeParse({ name });
  if (!parsed.success) return { error: "VALIDATION_ERROR" };

  const auth = await authorize(condominiumId);
  if ("error" in auth) return auth;
  try {
    const label = await apiUpdateUnitLabel(auth.accessToken, labelId, {
      name: parsed.data.name,
      ...(color !== undefined ? { color } : {}),
    });
    return { label };
  } catch (err) {
    return failure(err);
  }
}

export async function deleteLabelAction(condominiumId: string, labelId: string): Promise<LabelActionResult> {
  const auth = await authorize(condominiumId);
  if ("error" in auth) return auth;
  try {
    await apiDeleteUnitLabel(auth.accessToken, labelId);
    return {};
  } catch (err) {
    return failure(err);
  }
}

export async function getUnitLabelIdsAction(
  condominiumId: string,
  unitId: string
): Promise<{ error?: string; labelIds?: string[] }> {
  const auth = await authorize(condominiumId);
  if ("error" in auth) return auth;
  try {
    return { labelIds: await apiGetUnitLabelIds(auth.accessToken, unitId) };
  } catch (err) {
    return failure(err);
  }
}

/** Replaces the unit's labels in one call. An empty list removes them all. */
export async function setUnitLabelIdsAction(
  condominiumId: string,
  unitId: string,
  labelIds: string[]
): Promise<LabelActionResult> {
  const auth = await authorize(condominiumId);
  if ("error" in auth) return auth;
  try {
    await apiSetUnitLabelIds(auth.accessToken, unitId, labelIds);
    return {};
  } catch (err) {
    return failure(err);
  }
}
