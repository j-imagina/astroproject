"use client";

import { createContext, useContext, useMemo } from "react";
import { can, type PermissionAction } from "./access";
import type { Permissions, SpaceRole } from "./types";

/** What the signed-in user can do in the active space. Read-only: nothing below can change it. */
export type Access = Readonly<{
  role: SpaceRole | undefined;
  permissions: Readonly<Permissions>;
}>;

const AccessContext = createContext<Access | null>(null);

/** Freezes the object and everything under it, so the permissions can't be altered at runtime. */
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/**
 * Provides the active space's access to the client tree. The layout fills it from
 * the backend's permissions. The backend still checks every request; this only
 * decides what the UI offers.
 */
export function AccessProvider({
  role,
  permissions,
  children,
}: {
  role: SpaceRole | undefined;
  permissions: Permissions;
  children: React.ReactNode;
}) {
  const value = useMemo<Access>(
    () => deepFreeze({ role, permissions: { ...permissions, modules: { ...permissions.modules } } }),
    [ role, permissions ]
  );
  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}

/** The active space's access. Must be used inside an AccessProvider. */
export function useAccess(): Access {
  const access = useContext(AccessContext);
  if (!access) throw new Error("useAccess must be used inside AccessProvider");
  return access;
}

/** Whether the user can perform `action` on `module` in the active space. */
export function useCan(module: string, action: PermissionAction): boolean {
  return can(useAccess().permissions, module, action);
}
