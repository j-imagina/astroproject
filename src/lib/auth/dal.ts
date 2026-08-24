import "server-only";
import { cache } from "react";
import { getActiveSpaceCookie, getSessionCookie } from "./session";
import {
  me,
  getMySpaces as apiGetMySpaces,
  listTowers as apiListTowers,
  listUnits as apiListUnits,
  listUnitTypes as apiListUnitTypes,
  getTower as apiGetTower,
  getUnit as apiGetUnit,
  getCondominium as apiGetCondominium,
  listUnitOccupancy as apiListUnitOccupancy,
  listUnitAccountStatus as apiListUnitAccountStatus,
  countVehiclesForUnit as apiCountVehiclesForUnit,
  countActiveResidentsForUnit as apiCountActiveResidentsForUnit,
  hasParkingSpotForUnit as apiHasParkingSpotForUnit,
  getPerson as apiGetPerson,
  listResidentContractsForUnit as apiListResidentContractsForUnit,
  listOccupantsForContract as apiListOccupantsForContract,
  listOwnerUnitsForUnit as apiListOwnerUnitsForUnit,
  getOwner as apiGetOwner,
  listInvoicesForUnit as apiListInvoicesForUnit,
  listPaymentsForInvoice as apiListPaymentsForInvoice,
  listCommonAreas as apiListCommonAreas,
  listReservationsForPerson as apiListReservationsForPerson,
  listPeopleDirectory as apiListPeopleDirectory,
  getTourProgress as apiGetTourProgress,
} from "./api";
import type {
  ActiveSpace,
  AuthUser,
  MySpaces,
  Tower,
  Unit,
  UnitAccountStatus,
  UnitOccupancy,
  UnitType,
  Person,
  ResidentContract,
  ResidentContractOccupant,
  OwnerUnit,
  Owner,
  Invoice,
  Payment,
  CommonArea,
  CommonAreaReservation,
  PersonDirectoryEntry,
  PersonRole,
  Condominium,
} from "./types";

/**
 * Verifies the session cookie against the API (GET /api/auth/me) and returns the
 * authenticated user, or null. Memoized per request with React's `cache` so
 * multiple Server Components in the same render only pay for one lookup.
 *
 * This — not proxy.ts — is the real authorization boundary: proxy.ts only reads
 * the cookie optimistically to redirect early.
 */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await me(session.accessToken);
  } catch {
    return null;
  }
});

const EMPTY_SPACES: MySpaces = { adminOf: [], ownerOf: [], residentOf: [], guardOf: [] };

/**
 * Every workspace (condominium admin panel, or unit as owner/resident/guard)
 * the current session's person can act in. Memoized per request like
 * {@link getCurrentUser} — drives the post-login workspace switcher.
 */
export const getMySpaces = cache(async (): Promise<MySpaces> => {
  const session = await getSessionCookie();
  if (!session) return EMPTY_SPACES;

  try {
    return await apiGetMySpaces(session.accessToken);
  } catch {
    return EMPTY_SPACES;
  }
});

/**
 * The space the user picked from {@link getMySpaces}, or null if none was
 * picked yet. When there's exactly one space and no cookie — the common
 * single-condominium case, which never visits the /admin/spaces picker —
 * that lone space is treated as active without requiring an explicit pick.
 */
export const getActiveSpace = cache(async (): Promise<ActiveSpace | null> => {
  const cookie = await getActiveSpaceCookie();
  if (cookie) return cookie;

  const options = flattenSpaces(await getMySpaces());
  return options.length === 1 ? options[ 0 ] : null;
});

export function countSpaces(spaces: MySpaces): number {
  return spaces.adminOf.length + spaces.ownerOf.length + spaces.residentOf.length + spaces.guardOf.length;
}

/** Every tower in the given condominium. Memoized per request/condominiumId pair. */
export const getTowers = cache(async (condominiumId: string): Promise<Tower[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListTowers(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

/** Every unit in the given tower. Memoized per request/towerId pair. */
export const getUnitsForTower = cache(async (towerId: string): Promise<Unit[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListUnits(session.accessToken, towerId);
  } catch {
    return [];
  }
});

/** A single condominium by id, or null if not found/unauthorized. */
export const getCondominium = cache(async (id: string): Promise<Condominium | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await apiGetCondominium(session.accessToken, id);
  } catch {
    return null;
  }
});

/** Every unit type configured for the given condominium. Memoized per request/condominiumId pair. */
export const getUnitTypes = cache(async (condominiumId: string): Promise<UnitType[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListUnitTypes(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

/** A single tower by id, or null if not found/unauthorized. Memoized per request/towerId pair. */
export const getTower = cache(async (towerId: string): Promise<Tower | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await apiGetTower(session.accessToken, towerId);
  } catch {
    return null;
  }
});

/** A single unit by id, or null if not found/unauthorized. */
export const getUnit = cache(async (unitId: string): Promise<Unit | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await apiGetUnit(session.accessToken, unitId);
  } catch {
    return null;
  }
});

/** Occupancy (vacant/resident) for every unit in the given tower. */
export const getUnitOccupancyForTower = cache(
  async (towerId: string): Promise<UnitOccupancy[]> => {
    const session = await getSessionCookie();
    if (!session) return [];

    try {
      return await apiListUnitOccupancy(session.accessToken, towerId);
    } catch {
      return [];
    }
  }
);

/** Payment/account status for every unit in the given tower. */
export const getUnitAccountStatusForTower = cache(
  async (towerId: string): Promise<UnitAccountStatus[]> => {
    const session = await getSessionCookie();
    if (!session) return [];

    try {
      return await apiListUnitAccountStatus(session.accessToken, towerId);
    } catch {
      return [];
    }
  }
);

/** Number of vehicles registered to the given unit. */
export const getVehicleCountForUnit = cache(async (unitId: string): Promise<number> => {
  const session = await getSessionCookie();
  if (!session) return 0;

  try {
    return await apiCountVehiclesForUnit(session.accessToken, unitId);
  } catch {
    return 0;
  }
});

/** Number of residents currently living in the given unit. */
export const getResidentCountForUnit = cache(async (unitId: string): Promise<number> => {
  const session = await getSessionCookie();
  if (!session) return 0;

  try {
    return await apiCountActiveResidentsForUnit(session.accessToken, unitId);
  } catch {
    return 0;
  }
});

/** Whether the given unit has a parking spot assigned. */
export const getHasParkingSpotForUnit = cache(async (unitId: string): Promise<boolean> => {
  const session = await getSessionCookie();
  if (!session) return false;

  try {
    return await apiHasParkingSpotForUnit(session.accessToken, unitId);
  } catch {
    return false;
  }
});

/** Full contact details for a person by id, or null if not found/unauthorized. */
export const getPerson = cache(async (id: string): Promise<Person | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await apiGetPerson(session.accessToken, id);
  } catch (err) {
    console.error("getPerson failed:", id, err);
    return null;
  }
});

/** Full resident-contract history (active and past) for the given unit. */
export const getResidentContractsForUnit = cache(
  async (unitId: string): Promise<ResidentContract[]> => {
    const session = await getSessionCookie();
    if (!session) return [];

    try {
      return await apiListResidentContractsForUnit(session.accessToken, unitId);
    } catch {
      return [];
    }
  }
);

/** Every occupant of a single resident contract (primary tenant + co-occupants). */
export const getOccupantsForContract = cache(
  async (residentContractId: string): Promise<ResidentContractOccupant[]> => {
    const session = await getSessionCookie();
    if (!session) return [];

    try {
      return await apiListOccupantsForContract(session.accessToken, residentContractId);
    } catch {
      return [];
    }
  }
);

/** Full ownership history (active and past) for the given unit. */
export const getOwnerUnitsForUnit = cache(async (unitId: string): Promise<OwnerUnit[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListOwnerUnitsForUnit(session.accessToken, unitId);
  } catch {
    return [];
  }
});

/** A single owner (person link) by id, or null if not found/unauthorized. */
export const getOwner = cache(async (id: string): Promise<Owner | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await apiGetOwner(session.accessToken, id);
  } catch {
    return null;
  }
});

/** Every invoice issued for the given unit. */
export const getInvoicesForUnit = cache(async (unitId: string): Promise<Invoice[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListInvoicesForUnit(session.accessToken, unitId);
  } catch {
    return [];
  }
});

/** Every payment recorded against the given invoice. */
export const getPaymentsForInvoice = cache(async (invoiceId: string): Promise<Payment[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListPaymentsForInvoice(session.accessToken, invoiceId);
  } catch {
    return [];
  }
});

/** Every common area (amenity) configured for the given condominium. */
export const getCommonAreas = cache(async (condominiumId: string): Promise<CommonArea[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListCommonAreas(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

/** Every reservation made by the given person, across all common areas. */
export const getReservationsForPerson = cache(
  async (personId: string): Promise<CommonAreaReservation[]> => {
    const session = await getSessionCookie();
    if (!session) return [];

    try {
      return await apiListReservationsForPerson(session.accessToken, personId);
    } catch {
      return [];
    }
  }
);

/** Every person tied to the condominium, one row per role they hold. */
export const getPeopleDirectory = cache(
  async (condominiumId: string, role?: PersonRole): Promise<PersonDirectoryEntry[]> => {
    const session = await getSessionCookie();
    if (!session) return [];

    try {
      return await apiListPeopleDirectory(session.accessToken, condominiumId, role);
    } catch {
      return [];
    }
  }
);

/** Whether the current session's person has already completed the given guided tour. */
export const getTourCompleted = cache(async (tourKey: string): Promise<boolean> => {
  const session = await getSessionCookie();
  const user = await getCurrentUser();
  if (!session || !user?.person) return true; // no session/person yet — don't auto-play a tour that can't be persisted

  try {
    const progress = await apiGetTourProgress(session.accessToken, user.person.id, tourKey);
    return progress !== null;
  } catch {
    return true;
  }
});

/** Flattens {@link MySpaces} into a single list of pickable options for the switcher UI. */
export function flattenSpaces(spaces: MySpaces): ActiveSpace[] {
  return [
    ...spaces.adminOf.map((s) => ({
      role: "admin" as const,
      id: s.condominiumId,
      condominiumId: s.condominiumId,
      label: s.condominiumName,
    })),
    ...spaces.ownerOf.map((s) => ({
      role: "owner" as const,
      id: s.unitId,
      condominiumId: s.condominiumId,
      label: `${s.condominiumName} — ${s.towerName} ${s.unitNumber}`,
    })),
    ...spaces.residentOf.map((s) => ({
      role: "resident" as const,
      id: s.unitId,
      condominiumId: s.condominiumId,
      label: `${s.condominiumName} — ${s.towerName} ${s.unitNumber}`,
    })),
    ...spaces.guardOf.map((s) => ({
      role: "guard" as const,
      id: s.condominiumId,
      condominiumId: s.condominiumId,
      label: s.condominiumName,
    })),
  ];
}
