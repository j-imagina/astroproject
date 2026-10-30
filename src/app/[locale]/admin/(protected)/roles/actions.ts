"use server";

import {
  assignPersonRole as apiAssignPersonRole,
  createCondominiumRole as apiCreateCondominiumRole,
  deleteCondominiumRole as apiDeleteCondominiumRole,
  removePersonRole as apiRemovePersonRole,
  replaceCondominiumRolePermissions as apiReplaceCondominiumRolePermissions,
  updateCondominiumRole as apiUpdateCondominiumRole,
} from "@/lib/auth/api";
import { getActiveSpace } from "@/lib/auth/dal";
import { getSessionCookie } from "@/lib/auth/session";
import { ApiClientError, type BaseRole, type CondominiumRole } from "@/lib/auth/types";
import { isAdminSpace } from "@/lib/auth/access";

/**
 * Role management is only for the active space's administrator of that same
 * condominium. The backend checks it again; this keeps a stale or forged id
 * from reaching the API.
 */
async function authorize(condominiumId: string): Promise<{ accessToken: string } | { error: string }> {
  const activeSpace = await getActiveSpace();
  if (!isAdminSpace(activeSpace) || activeSpace.condominiumId !== condominiumId) return { error: "FORBIDDEN" };

  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };
  return { accessToken: session.accessToken };
}

/** The backend's error code, passed through so the screen can show the matching message. */
function failure(err: unknown): { error: string } {
  return { error: err instanceof ApiClientError ? err.code : "INTERNAL_ERROR" };
}

export type RoleResult = { error?: string; role?: CondominiumRole };
export type RoleActionResult = { error?: string };

export async function createRoleAction(
  condominiumId: string,
  name: string,
  baseRole: BaseRole
): Promise<RoleResult> {
  const auth = await authorize(condominiumId);
  if ("error" in auth) return auth;
  try {
    const role = await apiCreateCondominiumRole(auth.accessToken, condominiumId, { name: name.trim(), baseRole });
    return { role };
  } catch (err) {
    return failure(err);
  }
}

export async function renameRoleAction(condominiumId: string, roleId: string, name: string): Promise<RoleResult> {
  const auth = await authorize(condominiumId);
  if ("error" in auth) return auth;
  try {
    const role = await apiUpdateCondominiumRole(auth.accessToken, condominiumId, roleId, { name: name.trim() });
    return { role };
  } catch (err) {
    return failure(err);
  }
}

export async function deleteRoleAction(condominiumId: string, roleId: string): Promise<RoleActionResult> {
  const auth = await authorize(condominiumId);
  if ("error" in auth) return auth;
  try {
    await apiDeleteCondominiumRole(auth.accessToken, condominiumId, roleId);
    return {};
  } catch (err) {
    return failure(err);
  }
}

/** Replaces the whole permission list of a role in one call. The backend applies it atomically. */
export async function saveRolePermissionsAction(
  condominiumId: string,
  roleId: string,
  permissions: string[]
): Promise<RoleActionResult> {
  const auth = await authorize(condominiumId);
  if ("error" in auth) return auth;
  try {
    await apiReplaceCondominiumRolePermissions(auth.accessToken, condominiumId, roleId, permissions);
    return {};
  } catch (err) {
    return failure(err);
  }
}

/** `roleId` set: give the person that role. `null`: return them to their base system role. */
export async function setPersonRoleAction(
  condominiumId: string,
  personId: string,
  roleId: string | null
): Promise<RoleActionResult> {
  const auth = await authorize(condominiumId);
  if ("error" in auth) return auth;
  try {
    if (roleId) {
      await apiAssignPersonRole(auth.accessToken, condominiumId, personId, roleId);
    } else {
      await apiRemovePersonRole(auth.accessToken, condominiumId, personId);
    }
    return {};
  } catch (err) {
    return failure(err);
  }
}
