"use server";

import {
  createCollectionAccount,
  updateCollectionAccount,
  updateCollectionSettings,
} from "@/lib/auth/api";
import { isAdminSpace } from "@/lib/auth/access";
import { getActiveSpace } from "@/lib/auth/dal";
import { getSessionCookie } from "@/lib/auth/session";
import { ApiClientError, type CollectionAccount, type CollectionSettings } from "@/lib/auth/types";
import { collectionAccountSchema, type CollectionAccountFormValues } from "./validation";

/** Only the condominium's administrator changes collection setup. The API checks again. */
async function adminAccess(): Promise<{ condominiumId: string; accessToken: string } | { error: string }> {
  const activeSpace = await getActiveSpace();
  if (!isAdminSpace(activeSpace)) return { error: "FORBIDDEN" };
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };
  return { condominiumId: activeSpace.condominiumId, accessToken: session.accessToken };
}

/** The API's own code (collection_not_configured, ...), so the screen can explain what went wrong. */
function errorCode(err: unknown): string {
  return err instanceof ApiClientError ? (err.rawCode ?? err.code) : "INTERNAL_ERROR";
}

export async function setCollectionSettingAction(
  input: Partial<CollectionSettings>
): Promise<{ error?: string; settings?: CollectionSettings }> {
  const access = await adminAccess();
  if ("error" in access) return access;
  try {
    return { settings: await updateCollectionSettings(access.accessToken, access.condominiumId, input) };
  } catch (err) {
    return { error: errorCode(err) };
  }
}

/** `id` null creates an account; otherwise it changes the given one. */
export async function saveCollectionAccountAction(
  id: string | null,
  values: CollectionAccountFormValues
): Promise<{ error?: string; account?: CollectionAccount }> {
  const parsed = collectionAccountSchema.safeParse(values);
  if (!parsed.success) return { error: "VALIDATION_ERROR" };
  const access = await adminAccess();
  if ("error" in access) return access;
  const data = { ...parsed.data, instructions: parsed.data.instructions || null };
  try {
    const account = id
      ? await updateCollectionAccount(access.accessToken, access.condominiumId, id, data)
      : await createCollectionAccount(access.accessToken, access.condominiumId, data);
    return { account };
  } catch (err) {
    return { error: errorCode(err) };
  }
}

/** Accounts are deactivated, not deleted: old reports keep pointing at them. */
export async function setCollectionAccountActiveAction(
  id: string,
  isActive: boolean
): Promise<{ error?: string; account?: CollectionAccount }> {
  const access = await adminAccess();
  if ("error" in access) return access;
  try {
    const account = await updateCollectionAccount(access.accessToken, access.condominiumId, id, { isActive });
    return { account };
  } catch (err) {
    return { error: errorCode(err) };
  }
}
