import { isUnitScopedSpace, isPlatformSpace } from "./access";
import "server-only";
import { cache } from "react";
import { getActiveSpaceCookie, getSessionCookie } from "./session";
import type { CollectionAccount, CollectionSettings, PaymentAccount, PaymentMethodOption, Country, CondominiumRole, ContractListItem, PaymentInstruction, PaymentReport, PermissionCatalog, RoleAssignment, UnitLabel } from "./types";
import {
  listCondominiumRoles as apiListCondominiumRoles,
  listPermissionCatalog as apiListPermissionCatalog,
  listRoleAssignments as apiListRoleAssignments,
  listUnitLabels as apiListUnitLabels,
  getOwnerContract as apiGetOwnerContract,
  getResidentContract as apiGetResidentContract,
  listCondominiumContracts as apiListCondominiumContracts,
  listPaymentReports as apiListPaymentReports,
  getInvoice as apiGetInvoice,
  listPaymentInstructions as apiListPaymentInstructions,
  getCollectionSettings as apiGetCollectionSettings,
  listPaymentMethods as apiListPaymentMethods,
  listPaymentAccounts as apiListPaymentAccounts,
  listCollectionAccounts as apiListCollectionAccounts,
} from "./api";
import {
  me,
  getMySpaces as apiGetMySpaces,
  listTowers as apiListTowers,
  listUnits as apiListUnits,
  listUnitTypes as apiListUnitTypes,
  getTower as apiGetTower,
  getUnit as apiGetUnit,
  getCondominium as apiGetCondominium,
  getCondominiumSettings as apiGetCondominiumSettings,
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
  listInvoices as apiListInvoices,
  getInvoiceSummary as apiGetInvoiceSummary,
  listInvoiceTypes as apiListInvoiceTypes,
  listPaymentsForInvoice as apiListPaymentsForInvoice,
  listCommonAreas as apiListCommonAreas,
  getCommonArea as apiGetCommonArea,
  listReservationsForPerson as apiListReservationsForPerson,
  listReservationsForCommonArea as apiListReservationsForCommonArea,
  listSupportTicketsForPerson as apiListSupportTicketsForPerson,
  getSupportTicket as apiGetSupportTicket,
  listSupportMessages as apiListSupportMessages,
  listPeopleDirectory as apiListPeopleDirectory,
  getTourProgress as apiGetTourProgress,
  listPetTypes as apiListPetTypes,
  listPetsForPerson as apiListPetsForPerson,
  listPetsForUnit as apiListPetsForUnit,
  getMyPermissions as apiGetMyPermissions,
  listCondominiums as apiListCondominiums,
  listCountries as apiListCountries,
  getCondominiumSummary as apiGetCondominiumSummary,
  listParkingSpots as apiListParkingSpots,
  getParkingSpot as apiGetParkingSpot,
  listVehiclesForPerson as apiListVehiclesForPerson,
  listVehiclesForUnit as apiListVehiclesForUnit,
  getVehicle as apiGetVehicle,
  listGuards as apiListGuards,
  getGuard as apiGetGuard,
  listShiftTemplates as apiListShiftTemplates,
  listGuardAssignments as apiListGuardAssignments,
  listGuardClockEvents as apiListGuardClockEvents,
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
  SupportTicket,
  SupportMessage,
  PersonDirectoryEntry,
  PersonRole,
  Condominium,
  CondominiumSettings,
  Pet,
  PetType,
  Permissions,
  CondominiumSummary,
  PlatformAdmin,
  ParkingSpot,
  Vehicle,
  Guard,
  ShiftTemplate,
  GuardAssignment,
  GuardClockEvent,
  InvoiceType,
  InvoiceStatus,
  InvoiceSummary,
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

/**
 * Whether the platform tools (Condominiums/Clients — see sidebar.tsx's
 * PLATFORM_GROUP) should be reachable right now. Being a super_admin
 * alone isn't enough: if they've picked a real condominium as their
 * active space (role "admin", "owner", "resident", or "guard"), they're
 * "inside" that condominium, not the platform — same mutual exclusion the
 * sidebar nav already enforces. They'd need to switch back to "App" via
 * /admin/spaces first. No active space yet (role undefined) still counts
 * as platform-reachable, matching the sidebar's default before a pick.
 */
export async function canAccessPlatform(): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user?.isSuperAdmin) return false;

  const activeSpace = await getActiveSpace();
  return activeSpace === null || isPlatformSpace(activeSpace);
}

/**
 * Module permission hints (create/read/update/delete) for the current
 * active space — a UI-gating helper, not the authorization boundary
 * (RLS still enforces every request). Resolves condominiumId for an
 * admin/guard space, unitId for an owner/resident space; a super_admin
 * is recognized independently of any active space (see getCurrentUser).
 */
export const getPermissions = cache(async (): Promise<Permissions> => {
  const session = await getSessionCookie();
  const NONE_PERMISSIONS: Permissions = {
    role: "none",
    modules: {},
  };
  if (!session) return NONE_PERMISSIONS;

  const activeSpace = await getActiveSpace();
  const isUnitSpace = isUnitScopedSpace(activeSpace);

  try {
    return await apiGetMyPermissions(session.accessToken, {
      condominiumId: activeSpace && !isUnitSpace ? activeSpace.condominiumId : undefined,
      unitId: activeSpace && isUnitSpace ? activeSpace.id : undefined,
    });
  } catch {
    return NONE_PERMISSIONS;
  }
});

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

/** Which optional modules (pets, vehicles, parking, ...) are enabled for a condominium. */
export const getCondominiumSettings = cache(async (condominiumId: string): Promise<CondominiumSettings | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await apiGetCondominiumSettings(session.accessToken, condominiumId);
  } catch {
    return null;
  }
});

/** Every condominium visible to the caller — every one on the platform, for a super_admin. */
export const getCondominiums = cache(async (): Promise<Condominium[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListCondominiums(session.accessToken);
  } catch {
    return [];
  }
});

/** Public catalog, used to pick a condominium's country when it is created. */
export const getCountries = cache(async (): Promise<Country[]> => {
  try {
    return await apiListCountries();
  } catch {
    return [];
  }
});

/**
 * Every condominium administrator on the platform ("clients" of
 * habitapp) — for a super_admin only. Aggregated by fanning out one
 * people-directory (role=admin) call per condominium, the same shape
 * used elsewhere (e.g. getPetsForCondominium), since there's no single
 * "every admin" endpoint.
 */
export const getAllAdmins = cache(async (): Promise<PlatformAdmin[]> => {
  const condominiums = await getCondominiums();
  const entriesByCondo = await Promise.all(
    condominiums.map((condominium) => getPeopleDirectory(condominium.id, "admin"))
  );

  const byPerson = new Map<string, PlatformAdmin>();
  condominiums.forEach((condominium, index) => {
    for (const entry of entriesByCondo[ index ]) {
      const existing = byPerson.get(entry.personId);
      if (existing) {
        existing.condominiums.push({ id: condominium.id, name: condominium.name });
        continue;
      }
      byPerson.set(entry.personId, {
        personId: entry.personId,
        name: `${entry.firstName} ${entry.lastName}`.trim(),
        email: entry.email,
        phone: entry.phone,
        documentNumber: entry.documentNumber,
        condominiums: [ { id: condominium.id, name: condominium.name } ],
      });
    }
  });

  return Array.from(byPerson.values());
});

export const getCondominiumSummary = cache(async (condominiumId: string): Promise<CondominiumSummary | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await apiGetCondominiumSummary(session.accessToken, condominiumId);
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

/** Per-condominium pet catalog (dog/cat/other, seeded by default). */
export const getPetTypes = cache(async (condominiumId: string): Promise<PetType[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListPetTypes(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

/** Every pet this person is responsible for. */
export const getPetsForPerson = cache(async (personId: string): Promise<Pet[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListPetsForPerson(session.accessToken, personId);
  } catch {
    return [];
  }
});

/** Every pet registered to a given unit. */
export const getPetsForUnit = cache(async (unitId: string): Promise<Pet[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListPetsForUnit(session.accessToken, unitId);
  } catch {
    return [];
  }
});

/**
 * Every pet in the condominium. `pets` has no condominium_id column to
 * filter by directly (see person-tour-progress-style filterableColumns on
 * the backend) — only responsible_person_id or unit_id — so this fans out
 * one lookup per person in the directory and flattens the results.
 */
export const getPetsForCondominium = cache(async (condominiumId: string): Promise<Pet[]> => {
  const directory = await getPeopleDirectory(condominiumId);
  const personIds = Array.from(new Set(directory.map((entry) => entry.personId)));
  const petsByPerson = await Promise.all(personIds.map((personId) => getPetsForPerson(personId)));
  return petsByPerson.flat();
});

/** Every parking spot in the condominium — parking_spots has its own condominium_id, unlike pets/vehicles. */
export const getParkingSpots = cache(async (condominiumId: string): Promise<ParkingSpot[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListParkingSpots(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

export const getParkingSpot = cache(async (id: string): Promise<ParkingSpot | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await apiGetParkingSpot(session.accessToken, id);
  } catch {
    return null;
  }
});

/** Every vehicle this person is responsible for. */
export const getVehiclesForPerson = cache(async (personId: string): Promise<Vehicle[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListVehiclesForPerson(session.accessToken, personId);
  } catch {
    return [];
  }
});

/** Every vehicle registered to a given unit. */
export const getVehiclesForUnit = cache(async (unitId: string): Promise<Vehicle[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListVehiclesForUnit(session.accessToken, unitId);
  } catch {
    return [];
  }
});

/** Every vehicle in the condominium — same fan-out-by-person pattern as getPetsForCondominium. */
export const getVehiclesForCondominium = cache(async (condominiumId: string): Promise<Vehicle[]> => {
  const directory = await getPeopleDirectory(condominiumId);
  const personIds = Array.from(new Set(directory.map((entry) => entry.personId)));
  const vehiclesByPerson = await Promise.all(personIds.map((personId) => getVehiclesForPerson(personId)));
  return vehiclesByPerson.flat();
});

export const getVehicle = cache(async (id: string): Promise<Vehicle | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await apiGetVehicle(session.accessToken, id);
  } catch {
    return null;
  }
});

export const getGuards = cache(async (condominiumId: string): Promise<Guard[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListGuards(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

export const getGuard = cache(async (id: string): Promise<Guard | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await apiGetGuard(session.accessToken, id);
  } catch {
    return null;
  }
});

export const getShiftTemplates = cache(async (condominiumId: string): Promise<ShiftTemplate[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListShiftTemplates(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

export const getGuardAssignments = cache(async (guardId: string): Promise<GuardAssignment[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListGuardAssignments(session.accessToken, guardId);
  } catch {
    return [];
  }
});

export const getGuardClockEvents = cache(async (guardId: string): Promise<GuardClockEvent[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListGuardClockEvents(session.accessToken, guardId);
  } catch {
    return [];
  }
});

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

/** One page of a condominium's invoices, optionally narrowed to a unit or status. */
export const getInvoicePage = cache(
  async (
    condominiumId: string,
    page: number,
    unitId?: string,
    status?: InvoiceStatus,
    filters: { q?: string; invoiceTypeId?: string; dueOnFrom?: string; dueOnTo?: string; billingPeriodFrom?: string; billingPeriodTo?: string } = {}
  ): Promise<{ items: Invoice[]; total: number; pageSize: number }> => {
    const session = await getSessionCookie();
    if (!session) return { items: [], total: 0, pageSize: 20 };

    try {
      const result = await apiListInvoices(session.accessToken, { condominiumId, page, unitId, status, ...filters });
      return { items: result.items, total: result.pagination.total, pageSize: result.pagination.pageSize };
    } catch {
      return { items: [], total: 0, pageSize: 20 };
    }
  }
);

export const getInvoiceSummary = cache(
  async (
    condominiumId: string,
    filters: { billingPeriodFrom?: string; billingPeriodTo?: string } = {}
  ): Promise<InvoiceSummary> => {
    const empty: InvoiceSummary = { totals: { count: 0, invoiced: 0, collected: 0 }, byStatus: [], monthly: [] };
    const session = await getSessionCookie();
    if (!session) return empty;
    try {
      return await apiGetInvoiceSummary(session.accessToken, condominiumId, filters);
    } catch {
      return empty;
    }
  }
);

/** The condominium's charge types (administration fee, fines, etc.). */
export const getInvoiceTypes = cache(async (condominiumId: string): Promise<InvoiceType[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListInvoiceTypes(session.accessToken, condominiumId);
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

/** A single common area (amenity) by id. */
export const getCommonArea = cache(async (commonAreaId: string): Promise<CommonArea | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await apiGetCommonArea(session.accessToken, commonAreaId);
  } catch {
    return null;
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

/** Every reservation made against the given common area, across all persons. */
export const getReservationsForCommonArea = cache(
  async (commonAreaId: string): Promise<CommonAreaReservation[]> => {
    const session = await getSessionCookie();
    if (!session) return [];

    try {
      return await apiListReservationsForCommonArea(session.accessToken, commonAreaId);
    } catch {
      return [];
    }
  }
);

/**
 * Every reservation across every common area in the condominium. Reservations
 * have no condominium_id column of their own (only common_area_id), so this
 * fans out over the condominium's common areas and merges their reservations
 * — same shape of workaround as getPetsForCondominium.
 */
export const getReservationsForCondominium = cache(
  async (condominiumId: string): Promise<CommonAreaReservation[]> => {
    const areas = await getCommonAreas(condominiumId);
    const perArea = await Promise.all(areas.map((area) => getReservationsForCommonArea(area.id)));
    return perArea.flat();
  }
);

/** Every support ticket (PQRS) filed by the given person. */
export const getSupportTicketsForPerson = cache(async (personId: string): Promise<SupportTicket[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListSupportTicketsForPerson(session.accessToken, personId);
  } catch {
    return [];
  }
});

/** Every support ticket (PQRS) across the condominium — same fan-out-by-person pattern as getPetsForCondominium. */
export const getSupportTicketsForCondominium = cache(async (condominiumId: string): Promise<SupportTicket[]> => {
  const directory = await getPeopleDirectory(condominiumId);
  const personIds = Array.from(new Set(directory.map((entry) => entry.personId)));
  const ticketsByPerson = await Promise.all(personIds.map((personId) => getSupportTicketsForPerson(personId)));
  return ticketsByPerson.flat();
});

/** A single support ticket (PQRS) by id. */
export const getSupportTicket = cache(async (ticketId: string): Promise<SupportTicket | null> => {
  const session = await getSessionCookie();
  if (!session) return null;

  try {
    return await apiGetSupportTicket(session.accessToken, ticketId);
  } catch {
    return null;
  }
});

/** Every message in a support ticket's reply thread, oldest first. */
export const getSupportMessages = cache(async (ticketId: string): Promise<SupportMessage[]> => {
  const session = await getSessionCookie();
  if (!session) return [];

  try {
    return await apiListSupportMessages(session.accessToken, ticketId);
  } catch {
    return [];
  }
});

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

/** Unit labels of a condominium. Empty when the request can't be made. */
export const getUnitLabels = cache(async (condominiumId: string): Promise<UnitLabel[]> => {
  const session = await getSessionCookie();
  if (!session) return [];
  try {
    return await apiListUnitLabels(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

/** Permission catalog for the role editor. Empty when the request can't be made. */
export const getPermissionCatalog = cache(async (): Promise<PermissionCatalog> => {
  const session = await getSessionCookie();
  const empty: PermissionCatalog = { items: [], availableByBaseRole: { admin: [], guard: [], owner: [], resident: [] } };
  if (!session) return empty;
  try {
    return await apiListPermissionCatalog(session.accessToken);
  } catch {
    return empty;
  }
});

/** Roles of a condominium, system roles included. */
export const getCondominiumRoles = cache(async (condominiumId: string): Promise<CondominiumRole[]> => {
  const session = await getSessionCookie();
  if (!session) return [];
  try {
    return await apiListCondominiumRoles(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

/** Explicit role assignments of a condominium. People without one use their base system role. */
export const getRoleAssignments = cache(async (condominiumId: string): Promise<RoleAssignment[]> => {
  const session = await getSessionCookie();
  if (!session) return [];
  try {
    return await apiListRoleAssignments(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

/** Payment reports of the condominium. Empty when the request can't be made. */
export const getPaymentReports = cache(async (condominiumId: string): Promise<PaymentReport[]> => {
  const session = await getSessionCookie();
  if (!session) return [];
  try {
    return await apiListPaymentReports(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

/** The collection switches. Null when the request can't be made. */
export const getCollectionSettingsFor = cache(async (condominiumId: string): Promise<CollectionSettings | null> => {
  const session = await getSessionCookie();
  if (!session) return null;
  try {
    return await apiGetCollectionSettings(session.accessToken, condominiumId);
  } catch {
    return null;
  }
});

/** Every collection account of the condominium, deactivated ones included. Empty when the request can't be made. */
export const getCollectionAccounts = cache(async (condominiumId: string): Promise<CollectionAccount[]> => {
  const session = await getSessionCookie();
  if (!session) return [];
  try {
    return await apiListCollectionAccounts(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

/** The gateway accounts of the condominium, for its administrator. Empty when the request can't be made. */
export const getPaymentAccounts = cache(async (condominiumId: string): Promise<PaymentAccount[]> => {
  const session = await getSessionCookie();
  if (!session) return [];
  try {
    return await apiListPaymentAccounts(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

/** The verified online payment methods of the condominium. Empty when none are verified or the request fails. */
export const getPaymentMethods = cache(async (condominiumId: string): Promise<PaymentMethodOption[]> => {
  const session = await getSessionCookie();
  if (!session) return [];
  try {
    return await apiListPaymentMethods(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

/** The condominium's payment accounts, for the resident. Empty when the request can't be made. */
export const getPaymentInstructions = cache(async (condominiumId: string): Promise<PaymentInstruction[]> => {
  const session = await getSessionCookie();
  if (!session) return [];
  try {
    return await apiListPaymentInstructions(session.accessToken, condominiumId);
  } catch {
    return [];
  }
});

/** One invoice by id. Null when it doesn't exist or the caller can't see it. */
export const getInvoiceById = cache(async (id: string): Promise<Invoice | null> => {
  const session = await getSessionCookie();
  if (!session) return null;
  try {
    return await apiGetInvoice(session.accessToken, id);
  } catch {
    return null;
  }
});

/** Every contract of the condominium, across pages. Empty when the request can't be made. */
export const getCondominiumContracts = cache(async (condominiumId: string): Promise<ContractListItem[]> => {
  const session = await getSessionCookie();
  if (!session) return [];
  try {
    const rows: ContractListItem[] = [];
    // shortcut: stops after 50 pages (5,000 contracts), upgrade when a condominium gets more.
    for (let page = 1; page <= 50; page++) {
      const result = await apiListCondominiumContracts(session.accessToken, condominiumId, page);
      rows.push(...result.items);
      if (result.items.length === 0 || rows.length >= result.pagination.total) break;
    }
    return rows;
  } catch {
    return [];
  }
});

/** One ownership link by id. Null when it doesn't exist or the caller can't see it. */
export const getOwnerContractById = cache(async (id: string): Promise<OwnerUnit | null> => {
  const session = await getSessionCookie();
  if (!session) return null;
  try {
    return await apiGetOwnerContract(session.accessToken, id);
  } catch {
    return null;
  }
});

/** One lease by id. Null when it doesn't exist or the caller can't see it. */
export const getResidentContractById = cache(async (id: string): Promise<ResidentContract | null> => {
  const session = await getSessionCookie();
  if (!session) return null;
  try {
    return await apiGetResidentContract(session.accessToken, id);
  } catch {
    return null;
  }
});
