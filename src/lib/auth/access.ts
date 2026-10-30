import type { ActiveSpace, Permissions, SpaceRole } from "./types";

/**
 * Access checks in one place. Pages, actions and components ask these questions
 * instead of comparing role strings, so a change of roles (for example custom
 * roles per condominium) only has to be made here.
 *
 * The backend remains the authority: these checks only decide what the UI shows
 * and which code path a server action takes. The database rejects the rest.
 *
 * The space checks are type guards: after `if (!isAdminSpace(space)) return;`,
 * TypeScript knows `space` is not null, the same as the old `space.role` checks did.
 */

export type PermissionAction = "create" | "read" | "update" | "delete";

type SpaceLike = Pick<ActiveSpace, "role">;

/** True when the active space's role is one of `roles`. */
export function hasSpaceRole<T extends SpaceLike>(space: T | null | undefined, ...roles: SpaceRole[]): boolean {
  return space != null && roles.includes(space.role);
}

export function isAdminSpace<T extends SpaceLike>(space: T | null | undefined): space is T & { role: "admin" } {
  return hasSpaceRole(space, "admin");
}

/** Owners and residents act on their own unit, not on the whole condominium. */
export function isUnitScopedSpace<T extends SpaceLike>(space: T | null | undefined): space is T & { role: "owner" | "resident" } {
  return hasSpaceRole(space, "owner", "resident");
}

export function isPlatformSpace<T extends SpaceLike>(space: T | null | undefined): space is T & { role: "platform" } {
  return hasSpaceRole(space, "platform");
}

/** Whether the user can perform `action` on `module`, as the backend reported it. */
export function can(
  permissions: Pick<Permissions, "modules"> | null | undefined,
  module: string,
  action: PermissionAction
): boolean {
  return permissions?.modules[ module ]?.[ action ] === true;
}
