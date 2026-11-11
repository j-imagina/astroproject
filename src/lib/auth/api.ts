import "server-only";
import {
  ApiClientError,
  type ApiErrorCode,
  type ApiFailure,
  type AuthSession,
  type AuthUser,
  type CreateTowerInput,
  type CreateUnitInput,
  type DocumentType,
  type LoginInput,
  type MySpaces,
  type RegisterInput,
  type RequestPasswordResetInput,
  type ResetPasswordInput,
  type Tower,
  type Unit,
  type UnitAccountStatus,
  type UnitOccupancy,
  type UnitType,
  type Person,
  type ResidentContract,
  type ResidentContractOccupant,
  type OwnerUnit,
  type Owner,
  type Invoice,
  type InvoiceType,
  type InvoiceStatus,
  type InvoiceSummary,
  type CreateInvoiceInput,
  type CreatePaymentInput,
  type Payment,
  type CommonArea,
  type CreateCommonAreaInput,
  type CommonAreaReservation,
  type CreateReservationInput,
  type AvailabilitySlot,
  type SupportTicket,
  type CreateSupportTicketInput,
  type SupportMessage,
  type CreateSupportMessageInput,
  type PersonDirectoryEntry,
  type PersonRole,
  type RegisterOwnerInput,
  type RegisterResidentInput,
  type AddResidentContractOccupantInput,
  type RegisterGuardInput,
  type Condominium,
  type Country,
  type CreateCondominiumInput,
  type UpdateCondominiumInput,
  type CondominiumSettings,
  type Language,
  type UpdateCondominiumSettingsInput,
  type ClaimableCode,
  type PersonTourProgress,
  type Pet,
  type PetType,
  type CreatePetTypeInput,
  type CreatePetInput,
  type Permissions,
  type CondominiumSummary,
  type ParkingSpot,
  type CreateParkingSpotInput,
  type Vehicle,
  type CreateVehicleInput,
  type UpdatePersonInput,
  type Guard,
  type UpdateGuardInput,
  type ShiftTemplate,
  type CreateShiftTemplateInput,
  type GuardAssignment,
  type CreateGuardAssignmentInput,
  type GuardClockEvent,
  type CreateGuardClockEventInput,
  type BaseRole,
  type CondominiumRole,
  type PermissionCatalog,
  type RoleAssignment,
  type UnitLabel,
  type BatchInvoiceBody,
  type BatchInvoiceSummary,
  type FileItem,
  type ContractListItem,
  type PaymentReport,
  type PaymentInstruction,
  type CollectionSettings,
  type CollectionAccount,
  type PaymentMethodOption,
  type PaymentAccount,
} from "./types";

/**
 * Real calls to the habitapp/api Express backend. This file is "server-only"
 * and must only ever be imported from server-only code (Server Actions/
 * Components), never a client component — it's what makes this a BFF layer
 * rather than the browser talking to the API directly. `API_URL` comes from
 * .env.local.
 */

const API_URL = process.env.API_URL ?? "http://localhost:4000";

const KNOWN_ERROR_CODES = new Set<string>([
  "BAD_REQUEST", "VALIDATION_ERROR", "UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND", "CONFLICT",
  "DUPLICATE_ENTRY", "BUSINESS_RULE_VIOLATION", "INTERNAL_ERROR", "MODULE_DISABLED",
  "RESIDENT_ALREADY_ACTIVE", "OWNERSHIP_ALREADY_ACTIVE", "PARKING_SPOT_OCCUPIED",
  "DUPLICATE_INVOICE_PERIOD", "PERSON_ALREADY_GUARD", "DOCUMENT_ALREADY_REGISTERED",
  "EMAIL_ALREADY_REGISTERED", "RESIDENT_ALREADY_ACTIVE_IN_CONDOMINIUM", "ROUTE_NOT_FOUND",
  "FILE_TOO_LARGE", "FILE_TYPE_NOT_ALLOWED", "FILE_EMPTY", "FILE_REQUIRED", "FILE_NAME_TOO_LONG",
  "FILE_CONTENT_MISMATCH", "FILE_ACCESS_DENIED", "FILE_NOT_FOUND", "FILE_STORAGE_FAILED", "FILE_STORAGE_NOT_CONFIGURED",
] satisfies ApiErrorCode[]);

/**
 * The API sends lower-case resource codes. Normalize known codes to the
 * uppercase convention used by ApiErrorCode; collapse other resource codes
 * onto generic codes and fall back to HTTP status.
 */
function normalizeErrorCode(raw: string | undefined, status: number): ApiErrorCode {
  const upper = (raw ?? "").toUpperCase();
  if (KNOWN_ERROR_CODES.has(upper)) return upper as ApiErrorCode;
  if (upper.startsWith("FILE_")) return upper as ApiErrorCode;
  if (upper.endsWith("MODULE_DISABLED")) return "MODULE_DISABLED";
  if (upper.endsWith("NOT_FOUND")) return "NOT_FOUND";
  if (upper.includes("DUPLICATE") || upper.includes("ALREADY")) return "DUPLICATE_ENTRY";

  if (status === 400) return "BAD_REQUEST";
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 422) return "VALIDATION_ERROR";
  return "INTERNAL_ERROR";
}

async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; accessToken?: string; condominiumId?: string; idempotencyKey?: string } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (options.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }
  if (options.condominiumId) {
    headers["X-Condominium-Id"] = options.condominiumId;
  }
  if (options.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }

  const res = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  // A successful DELETE (or any 204) has no body — createCrudRouter's
  // deleteById route responds this way, not with the {success,data} envelope.
  if (res.status === 204) {
    if (!res.ok) throw new ApiClientError("INTERNAL_ERROR", "Request failed");
    return undefined as T;
  }

  const json = await res.json().catch(() => null);

  if (!res.ok || !json?.success) {
    const failure = json as ApiFailure | null;
    const code = normalizeErrorCode(failure?.code, res.status);
    throw new ApiClientError(code, failure?.error ?? "Request failed", failure?.details, failure?.code);
  }

  return json.data as T;
}

export async function login(input: LoginInput): Promise<AuthSession> {
  return apiFetch<AuthSession>("/api/auth/login", { method: "POST", body: input });
}

export async function me(accessToken: string): Promise<AuthUser> {
  return apiFetch<AuthUser>("/api/auth/me", { accessToken });
}

export async function refresh(refreshToken: string): Promise<AuthSession> {
  return apiFetch<AuthSession>("/api/auth/refresh", { method: "POST", body: { refreshToken } });
}

export async function register(input: RegisterInput): Promise<AuthSession> {
  return apiFetch<AuthSession>("/api/auth/register", { method: "POST", body: input });
}

export async function getMySpaces(accessToken: string): Promise<MySpaces> {
  return apiFetch<MySpaces>("/api/auth/me/spaces", { accessToken });
}

/**
 * Resolves the caller's role for one specific space (condominiumId for
 * admin/guard, unitId for owner/resident) and the module permission map
 * that goes with it — a UI-gating hint, not the authorization boundary
 * (RLS still is). Role is always re-derived server-side from the
 * caller's real spaces, never trusted from the request.
 */
export async function getMyPermissions(
  accessToken: string,
  params: { condominiumId?: string; unitId?: string }
): Promise<Permissions> {
  const query = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([ , value ]) => value !== undefined)) as Record<string, string>
  );
  return apiFetch<Permissions>(`/api/auth/me/permissions?${query}`, { accessToken });
}

/** Shape of the paginated list envelope every createCrudRouter list route returns. */
type ApiList<T> = { items: T[]; pagination: { page: number; pageSize: number; total: number } };

export async function listDocumentTypes(countryId?: string): Promise<DocumentType[]> {
  const query = countryId ? `?${new URLSearchParams({ countryId })}` : "";
  const { items } = await apiFetch<ApiList<DocumentType>>(`/api/document-types${query}`);
  return items;
}

/**
 * Every condominium visible to the caller. For a regular admin/guard this
 * is just the ones they belong to (RLS); for a super_admin, RLS returns
 * every condominium on the platform (fn_is_super_admin folds into
 * fn_is_condo_admin, which condominiums_select_member is built on).
 */
export async function listCondominiums(accessToken: string): Promise<Condominium[]> {
  const query = new URLSearchParams({ pageSize: "100" });
  const { items } = await apiFetch<ApiList<Condominium>>(`/api/condominiums?${query}`, { accessToken });
  return items;
}

export async function getCondominiumSummary(
  accessToken: string,
  condominiumId: string
): Promise<CondominiumSummary> {
  return apiFetch<CondominiumSummary>(`/api/reports/condominium-summary/${condominiumId}`, { accessToken });
}

export async function getCondominium(accessToken: string, id: string): Promise<Condominium> {
  return apiFetch<Condominium>(`/api/condominiums/${id}`, { accessToken });
}

/** Which optional modules are enabled for a condominium (missing row on the backend == everything enabled). */
export async function getCondominiumSettings(
  accessToken: string,
  condominiumId: string
): Promise<CondominiumSettings> {
  return apiFetch<CondominiumSettings>(`/api/condominiums/${condominiumId}/settings`, { accessToken });
}

/** Languages the interface supports. Public, so the token is optional. */
export async function listLanguages(accessToken?: string): Promise<Language[]> {
  const { items } = await apiFetch<ApiList<Language>>("/api/languages?pageSize=100", { accessToken });
  return items;
}

/** Turns modules on/off for a condominium — only send the fields the admin actually changed. */
export async function updateCondominiumSettings(
  accessToken: string,
  condominiumId: string,
  input: UpdateCondominiumSettingsInput
): Promise<CondominiumSettings> {
  return apiFetch<CondominiumSettings>(`/api/condominiums/${condominiumId}/settings`, {
    method: "PATCH",
    body: input,
    accessToken,
  });
}

/** Countries the platform operates in — today there's realistically just one, but don't assume the id. */
export async function listCountries(): Promise<Country[]> {
  const pageSize = 100;
  const first = await apiFetch<ApiList<Country>>(`/api/countries?page=1&pageSize=${pageSize}`);
  const pages = Math.ceil(first.pagination.total / pageSize);
  if (pages <= 1) return first.items;
  const rest = await Promise.all(
    Array.from({ length: pages - 1 }, (_, index) =>
      apiFetch<ApiList<Country>>(`/api/countries?page=${index + 2}&pageSize=${pageSize}`)
    )
  );
  return [ ...first.items, ...rest.flatMap((page) => page.items) ];
}

/**
 * Creates a brand-new condominium for the current founding admin, via
 * fn_create_condominium — this single insert also auto-provisions default
 * catalogs, condominium settings, and the per-condominium placeholder
 * "Administración" owner via DB triggers.
 */
export async function createCondominium(
  accessToken: string,
  input: CreateCondominiumInput
): Promise<{ condominiumId: string }> {
  return apiFetch<{ condominiumId: string }>("/api/condominiums", {
    method: "POST",
    body: input,
    accessToken,
  });
}

/** Edits a condominium's own data (name, location, area, active flag) — returns the updated row. */
export async function updateCondominium(
  accessToken: string,
  id: string,
  input: UpdateCondominiumInput
): Promise<Condominium> {
  return apiFetch<Condominium>(`/api/condominiums/${id}`, { method: "PATCH", body: input, accessToken });
}

/**
 * Public check (no session) for the sign-up form: does this document have a
 * profile an admin already registered, that nobody has claimed yet? Tri-state
 * — "CLAIMABLE" (proceed to sign-up), "ALREADY_CLAIMED" (point at login/
 * recover), or "NOT_FOUND" (wrong type+number combination, or genuinely
 * never registered — deliberately indistinguishable, see backend comment).
 */
export async function checkClaimable(
  documentTypeId: string,
  documentNumber: string
): Promise<ClaimableCode> {
  const query = new URLSearchParams({ documentTypeId, documentNumber });
  const { code } = await apiFetch<{ claimable: boolean; code: ClaimableCode }>(
    `/api/people/claimable?${query}`
  );
  return code;
}

export async function requestPasswordReset(
  input: RequestPasswordResetInput
): Promise<{ message: string }> {
  return apiFetch("/api/auth/forgot-password", { method: "POST", body: input });
}

export async function resetPassword(input: ResetPasswordInput): Promise<{ message: string }> {
  return apiFetch("/api/auth/reset-password", { method: "POST", body: input });
}

export async function listTowers(accessToken: string, condominiumId: string): Promise<Tower[]> {
  const query = new URLSearchParams({ condominiumId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<Tower>>(`/api/towers?${query}`, { accessToken });
  return items;
}

export async function createTower(accessToken: string, input: CreateTowerInput): Promise<Tower> {
  return apiFetch<Tower>("/api/towers", { method: "POST", body: input, accessToken });
}

export async function listUnits(accessToken: string, towerId: string): Promise<Unit[]> {
  const query = new URLSearchParams({ towerId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<Unit>>(`/api/units?${query}`, { accessToken });
  return items;
}

export async function createUnit(accessToken: string, input: CreateUnitInput): Promise<Unit> {
  return apiFetch<Unit>("/api/units", { method: "POST", body: input, accessToken });
}

export async function getUnit(accessToken: string, id: string): Promise<Unit> {
  return apiFetch<Unit>(`/api/units/${id}`, { accessToken });
}

export async function updateUnit(
  accessToken: string,
  id: string,
  input: Partial<CreateUnitInput>
): Promise<Unit> {
  return apiFetch<Unit>(`/api/units/${id}`, { method: "PATCH", body: input, accessToken });
}

export async function listUnitTypes(accessToken: string, condominiumId: string): Promise<UnitType[]> {
  const query = new URLSearchParams({ condominiumId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<UnitType>>(`/api/unit-types?${query}`, { accessToken });
  return items;
}

/** Per-condominium pet catalog (dog/cat/other, seeded by default — see fn_seed_default_catalogs). */
export async function listPetTypes(accessToken: string, condominiumId: string): Promise<PetType[]> {
  const query = new URLSearchParams({ condominiumId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<PetType>>(`/api/pet-types?${query}`, { accessToken });
  return items;
}

export async function createPetType(accessToken: string, input: CreatePetTypeInput): Promise<PetType> {
  return apiFetch<PetType>("/api/pet-types", { method: "POST", body: input, accessToken });
}

export async function updatePetType(
  accessToken: string,
  id: string,
  // `code: null` clears the stored code.
  input: Partial<Omit<CreatePetTypeInput, "condominiumId" | "code">> & { code?: string | null }
): Promise<PetType> {
  return apiFetch<PetType>(`/api/pet-types/${id}`, { method: "PATCH", body: input, accessToken });
}

export async function deletePetType(accessToken: string, id: string): Promise<void> {
  await apiFetch<void>(`/api/pet-types/${id}`, { method: "DELETE", accessToken });
}

/** Every pet this person is responsible for. */
export async function listPetsForPerson(accessToken: string, responsiblePersonId: string): Promise<Pet[]> {
  const query = new URLSearchParams({ responsiblePersonId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<Pet>>(`/api/pets?${query}`, { accessToken });
  return items;
}

/** Every pet registered to a given unit. */
export async function listPetsForUnit(accessToken: string, unitId: string): Promise<Pet[]> {
  const query = new URLSearchParams({ unitId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<Pet>>(`/api/pets?${query}`, { accessToken });
  return items;
}

export async function createPet(accessToken: string, input: CreatePetInput): Promise<Pet> {
  return apiFetch<Pet>("/api/pets", { method: "POST", body: input, accessToken });
}

export async function deletePet(accessToken: string, id: string): Promise<void> {
  await apiFetch<void>(`/api/pets/${id}`, { method: "DELETE", accessToken });
}

export async function updatePet(accessToken: string, id: string, input: Partial<CreatePetInput>): Promise<Pet> {
  return apiFetch<Pet>(`/api/pets/${id}`, { method: "PATCH", body: input, accessToken });
}

/** Every parking spot in the condominium. */
export async function listParkingSpots(accessToken: string, condominiumId: string): Promise<ParkingSpot[]> {
  const query = new URLSearchParams({ condominiumId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<ParkingSpot>>(`/api/parking-spots?${query}`, { accessToken });
  return items;
}

export async function getParkingSpot(accessToken: string, id: string): Promise<ParkingSpot> {
  return apiFetch<ParkingSpot>(`/api/parking-spots/${id}`, { accessToken });
}

export async function createParkingSpot(
  accessToken: string,
  input: CreateParkingSpotInput
): Promise<ParkingSpot> {
  return apiFetch<ParkingSpot>("/api/parking-spots", { method: "POST", body: input, accessToken });
}

export async function deleteParkingSpot(accessToken: string, id: string): Promise<void> {
  await apiFetch<void>(`/api/parking-spots/${id}`, { method: "DELETE", accessToken });
}

export async function updateParkingSpot(
  accessToken: string,
  id: string,
  input: Partial<CreateParkingSpotInput>
): Promise<ParkingSpot> {
  return apiFetch<ParkingSpot>(`/api/parking-spots/${id}`, { method: "PATCH", body: input, accessToken });
}

/** Every vehicle this person is responsible for. */
export async function listVehiclesForPerson(accessToken: string, responsiblePersonId: string): Promise<Vehicle[]> {
  const query = new URLSearchParams({ responsiblePersonId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<Vehicle>>(`/api/vehicles?${query}`, { accessToken });
  return items;
}

/** Every vehicle registered to a given unit. */
export async function listVehiclesForUnit(accessToken: string, unitId: string): Promise<Vehicle[]> {
  const query = new URLSearchParams({ unitId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<Vehicle>>(`/api/vehicles?${query}`, { accessToken });
  return items;
}

export async function createVehicle(accessToken: string, input: CreateVehicleInput): Promise<Vehicle> {
  return apiFetch<Vehicle>("/api/vehicles", { method: "POST", body: input, accessToken });
}

export async function deleteVehicle(accessToken: string, id: string): Promise<void> {
  await apiFetch<void>(`/api/vehicles/${id}`, { method: "DELETE", accessToken });
}

export async function getVehicle(accessToken: string, id: string): Promise<Vehicle> {
  return apiFetch<Vehicle>(`/api/vehicles/${id}`, { accessToken });
}

export async function updateVehicle(
  accessToken: string,
  id: string,
  input: Partial<CreateVehicleInput>
): Promise<Vehicle> {
  return apiFetch<Vehicle>(`/api/vehicles/${id}`, { method: "PATCH", body: input, accessToken });
}

export async function getTower(accessToken: string, id: string): Promise<Tower> {
  return apiFetch<Tower>(`/api/towers/${id}`, { accessToken });
}

export async function updateTower(
  accessToken: string,
  id: string,
  input: Partial<CreateTowerInput>
): Promise<Tower> {
  return apiFetch<Tower>(`/api/towers/${id}`, { method: "PATCH", body: input, accessToken });
}

export async function listUnitOccupancy(
  accessToken: string,
  towerId: string
): Promise<UnitOccupancy[]> {
  const query = new URLSearchParams({ towerId });
  return apiFetch<UnitOccupancy[]>(`/api/reports/unit-occupancy?${query}`, { accessToken });
}

export async function listUnitAccountStatus(
  accessToken: string,
  towerId: string
): Promise<UnitAccountStatus[]> {
  const query = new URLSearchParams({ towerId });
  return apiFetch<UnitAccountStatus[]>(`/api/reports/unit-account-status?${query}`, {
    accessToken,
  });
}

export async function countVehiclesForUnit(accessToken: string, unitId: string): Promise<number> {
  const query = new URLSearchParams({ unitId, pageSize: "1" });
  const { pagination } = await apiFetch<ApiList<unknown>>(`/api/vehicles?${query}`, {
    accessToken,
  });
  return pagination.total;
}

/** Count of residents (occupants of active contracts) currently living in the unit. */
export async function countActiveResidentsForUnit(
  accessToken: string,
  unitId: string
): Promise<number> {
  const contracts = await listResidentContractsForUnit(accessToken, unitId);
  const activeContractIds = contracts.filter(isResidentContractActive).map((c) => c.id);
  if (activeContractIds.length === 0) return 0;

  const counts = await Promise.all(
    activeContractIds.map((id) => listOccupantsForContract(accessToken, id))
  );
  return counts.reduce((total, occupants) => total + occupants.length, 0);
}

/** True if a resident contract (given its actualEndDate/endDate) is currently active — mirrors fn_resident_contract_is_active. */
export function isResidentContractActive(contract: ResidentContract): boolean {
  if (contract.actualEndDate) return false;
  if (!contract.endDate) return true;
  return contract.endDate >= new Date().toISOString().slice(0, 10);
}

export async function hasParkingSpotForUnit(accessToken: string, unitId: string): Promise<boolean> {
  const query = new URLSearchParams({ unitId, pageSize: "1" });
  const { pagination } = await apiFetch<ApiList<unknown>>(`/api/parking-spots?${query}`, {
    accessToken,
  });
  return pagination.total > 0;
}

export async function getPerson(accessToken: string, id: string): Promise<Person> {
  return apiFetch<Person>(`/api/people/${id}`, { accessToken });
}

export async function updatePerson(
  accessToken: string,
  id: string,
  input: Partial<UpdatePersonInput>
): Promise<Person> {
  return apiFetch<Person>(`/api/people/${id}`, { method: "PATCH", body: input, accessToken });
}

export async function getProfileImageUrl(accessToken: string, personId: string): Promise<{ url: string; expiresIn: number }> {
  return apiFetch<{ url: string; expiresIn: number }>(`/api/people/${personId}/profile-image/url`, { accessToken });
}

export async function uploadProfileImage(accessToken: string, personId: string, file: File): Promise<{ hasProfileImage: boolean }> {
  const form = new FormData();
  form.set("file", file);
  const response = await fetch(`${API_URL}/api/people/${personId}/profile-image`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
    cache: "no-store",
  });
  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.success) {
    const failure = json as ApiFailure | null;
    throw new ApiClientError(normalizeErrorCode(failure?.code, response.status), failure?.error ?? "Request failed", failure?.details, failure?.code);
  }
  return json.data as { hasProfileImage: boolean };
}

export async function deleteProfileImage(accessToken: string, personId: string): Promise<void> {
  await apiFetch<void>(`/api/people/${personId}/profile-image`, { method: "DELETE", accessToken });
}

/** Full resident-contract history for a unit (active and past), newest start-date first. */
export async function listResidentContractsForUnit(
  accessToken: string,
  unitId: string
): Promise<ResidentContract[]> {
  const query = new URLSearchParams({ unitId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<ResidentContract>>(
    `/api/resident-contracts?${query}`,
    { accessToken }
  );
  return items;
}

/** Every occupant (primary tenant + co-occupants) of a single resident contract. */
export async function listOccupantsForContract(
  accessToken: string,
  residentContractId: string
): Promise<ResidentContractOccupant[]> {
  const query = new URLSearchParams({ residentContractId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<ResidentContractOccupant>>(
    `/api/resident-contracts/occupants?${query}`,
    { accessToken }
  );
  return items;
}

/** Full ownership history for a unit (active and sold), including co-ownership rows. */
export async function listOwnerUnitsForUnit(
  accessToken: string,
  unitId: string
): Promise<OwnerUnit[]> {
  const query = new URLSearchParams({ unitId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<OwnerUnit>>(`/api/owner-contracts?${query}`, {
    accessToken,
  });
  return items;
}

export async function getOwner(accessToken: string, id: string): Promise<Owner> {
  return apiFetch<Owner>(`/api/owners/${id}`, { accessToken });
}

/** Closes an owner_units row (sets soldOn) — the required first step of a real-to-real ownership transfer. */
export async function closeOwnerUnit(
  accessToken: string,
  ownerUnitId: string,
  soldOn: string
): Promise<OwnerUnit> {
  return apiFetch<OwnerUnit>(`/api/owner-contracts/${ownerUnitId}`, {
    method: "PATCH",
    body: { soldOn },
    accessToken,
  });
}

export async function listInvoicesForUnit(accessToken: string, unitId: string): Promise<Invoice[]> {
  const query = new URLSearchParams({ unitId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<Invoice>>(`/api/invoices?${query}`, { accessToken });
  return items;
}

export async function listPaymentsForInvoice(
  accessToken: string,
  invoiceId: string
): Promise<Payment[]> {
  const query = new URLSearchParams({ invoiceId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<Payment>>(`/api/payments?${query}`, { accessToken });
  return items;
}

export type InvoiceFilters = {
  condominiumId: string;
  unitId?: string;
  status?: InvoiceStatus;
  q?: string;
  invoiceTypeId?: string;
  dueOnFrom?: string;
  dueOnTo?: string;
  billingPeriodFrom?: string;
  billingPeriodTo?: string;
  page?: number;
  pageSize?: number;
};

/** One page of a condominium's invoices. condominiumId is required by the API for this list. */
export async function listInvoices(
  accessToken: string,
  filters: InvoiceFilters
): Promise<ApiList<Invoice>> {
  const query = new URLSearchParams({
    condominiumId: filters.condominiumId,
    page: String(filters.page ?? 1),
    pageSize: String(filters.pageSize ?? 20),
  });
  if (filters.unitId) query.set("unitId", filters.unitId);
  if (filters.status) query.set("status", filters.status);
  if (filters.q) query.set("q", filters.q);
  if (filters.invoiceTypeId) query.set("invoiceTypeId", filters.invoiceTypeId);
  if (filters.dueOnFrom) query.set("dueOnFrom", filters.dueOnFrom);
  if (filters.dueOnTo) query.set("dueOnTo", filters.dueOnTo);
  if (filters.billingPeriodFrom) query.set("billingPeriodFrom", filters.billingPeriodFrom);
  if (filters.billingPeriodTo) query.set("billingPeriodTo", filters.billingPeriodTo);
  return apiFetch<ApiList<Invoice>>(`/api/invoices?${query}`, { accessToken });
}

export async function getInvoiceSummary(
  accessToken: string,
  condominiumId: string,
  filters: { billingPeriodFrom?: string; billingPeriodTo?: string } = {}
): Promise<InvoiceSummary> {
  const query = new URLSearchParams();
  if (filters.billingPeriodFrom) query.set("billingPeriodFrom", filters.billingPeriodFrom);
  if (filters.billingPeriodTo) query.set("billingPeriodTo", filters.billingPeriodTo);
  const suffix = query.size ? `?${query}` : "";
  return apiFetch<InvoiceSummary>(`/api/condominiums/${condominiumId}/invoices/summary${suffix}`, { accessToken });
}

export async function createInvoice(accessToken: string, input: CreateInvoiceInput): Promise<Invoice> {
  return apiFetch<Invoice>("/api/invoices", { method: "POST", body: input, accessToken });
}

export async function updateInvoice(
  accessToken: string,
  id: string,
  input: Partial<CreateInvoiceInput>
): Promise<Invoice> {
  return apiFetch<Invoice>(`/api/invoices/${id}`, { method: "PATCH", body: input, accessToken });
}

export async function listInvoiceTypes(accessToken: string, condominiumId: string): Promise<InvoiceType[]> {
  const query = new URLSearchParams({ condominiumId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<InvoiceType>>(`/api/invoice-types?${query}`, { accessToken });
  return items;
}

export async function createPayment(accessToken: string, input: CreatePaymentInput): Promise<Payment> {
  return apiFetch<Payment>("/api/payments", { method: "POST", body: input, accessToken });
}

export async function listCommonAreas(
  accessToken: string,
  condominiumId: string
): Promise<CommonArea[]> {
  const query = new URLSearchParams({ condominiumId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<CommonArea>>(`/api/common-areas?${query}`, {
    accessToken,
  });
  return items;
}

export async function getCommonArea(accessToken: string, id: string): Promise<CommonArea> {
  return apiFetch<CommonArea>(`/api/common-areas/${id}`, { accessToken });
}

export async function createCommonArea(
  accessToken: string,
  input: CreateCommonAreaInput
): Promise<CommonArea> {
  return apiFetch<CommonArea>("/api/common-areas", { method: "POST", body: input, accessToken });
}

export async function updateCommonArea(
  accessToken: string,
  id: string,
  input: Partial<CreateCommonAreaInput>
): Promise<CommonArea> {
  return apiFetch<CommonArea>(`/api/common-areas/${id}`, { method: "PATCH", body: input, accessToken });
}

export async function listReservationsForPerson(
  accessToken: string,
  personId: string
): Promise<CommonAreaReservation[]> {
  const query = new URLSearchParams({ personId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<CommonAreaReservation>>(`/api/reservations?${query}`, {
    accessToken,
  });
  return items;
}

export async function listReservationsForCommonArea(
  accessToken: string,
  commonAreaId: string
): Promise<CommonAreaReservation[]> {
  const query = new URLSearchParams({ commonAreaId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<CommonAreaReservation>>(`/api/reservations?${query}`, {
    accessToken,
  });
  return items;
}

export async function createReservation(
  accessToken: string,
  input: CreateReservationInput
): Promise<CommonAreaReservation> {
  return apiFetch<CommonAreaReservation>("/api/reservations", { method: "POST", body: input, accessToken });
}

export async function updateReservation(
  accessToken: string,
  id: string,
  input: Partial<CreateReservationInput>
): Promise<CommonAreaReservation> {
  return apiFetch<CommonAreaReservation>(`/api/reservations/${id}`, { method: "PATCH", body: input, accessToken });
}

/** Busy time ranges only — no personId/fee/status, so any condo member can check this before booking. */
export async function getCommonAreaAvailability(
  accessToken: string,
  commonAreaId: string,
  date: string
): Promise<AvailabilitySlot[]> {
  const query = new URLSearchParams({ date });
  return apiFetch<AvailabilitySlot[]>(`/api/common-areas/${commonAreaId}/availability?${query}`, { accessToken });
}

export async function listSupportTicketsForPerson(
  accessToken: string,
  personId: string
): Promise<SupportTicket[]> {
  const query = new URLSearchParams({ personId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<SupportTicket>>(`/api/support-tickets?${query}`, { accessToken });
  return items;
}

export async function getSupportTicket(accessToken: string, id: string): Promise<SupportTicket> {
  return apiFetch<SupportTicket>(`/api/support-tickets/${id}`, { accessToken });
}

export async function createSupportTicket(
  accessToken: string,
  input: CreateSupportTicketInput
): Promise<SupportTicket> {
  return apiFetch<SupportTicket>("/api/support-tickets", { method: "POST", body: input, accessToken });
}

export async function updateSupportTicketStatus(
  accessToken: string,
  id: string,
  status: SupportTicket[ "status" ]
): Promise<SupportTicket> {
  return apiFetch<SupportTicket>(`/api/support-tickets/${id}`, { method: "PATCH", body: { status }, accessToken });
}

export async function listSupportMessages(accessToken: string, ticketId: string): Promise<SupportMessage[]> {
  const query = new URLSearchParams({ ticketId, pageSize: "200" });
  const { items } = await apiFetch<ApiList<SupportMessage>>(`/api/support-messages?${query}`, { accessToken });
  return items;
}

/**
 * Every support message created after `since`, across every ticket the
 * caller is authorized to see (RLS-scoped server-side — no ticketId/
 * condominiumId needed here). One query for "what's new", instead of the
 * per-ticket fan-out listSupportMessages would require to answer that.
 */
export async function listRecentSupportMessages(accessToken: string, since: string): Promise<SupportMessage[]> {
  const query = new URLSearchParams({ since });
  const { items } = await apiFetch<{ items: SupportMessage[] }>(`/api/support-messages/recent?${query}`, {
    accessToken,
  });
  return items;
}

export async function createSupportMessage(
  accessToken: string,
  input: CreateSupportMessageInput
): Promise<SupportMessage> {
  return apiFetch<SupportMessage>("/api/support-messages", { method: "POST", body: input, accessToken });
}

/** Every person tied to the condominium, one row per role they hold (owner/resident/guard/admin). */
export async function listPeopleDirectory(
  accessToken: string,
  condominiumId: string,
  role?: PersonRole
): Promise<PersonDirectoryEntry[]> {
  const query = role ? `?${new URLSearchParams({ role })}` : "";
  return apiFetch<PersonDirectoryEntry[]>(
    `/api/reports/people-directory/${condominiumId}${query}`,
    { accessToken }
  );
}

export async function registerOwner(
  accessToken: string,
  input: RegisterOwnerInput
): Promise<{ ownerUnitId: string }> {
  return apiFetch<{ ownerUnitId: string }>("/api/people/register-owner", {
    method: "POST",
    body: input,
    accessToken,
  });
}

export async function registerResident(
  accessToken: string,
  input: RegisterResidentInput
): Promise<{ residentContractId: string }> {
  return apiFetch<{ residentContractId: string }>("/api/people/register-resident", {
    method: "POST",
    body: input,
    accessToken,
  });
}

/** Whether the given person has already completed the given guided tour (by tourKey). */
export async function getTourProgress(
  accessToken: string,
  personId: string,
  tourKey: string
): Promise<PersonTourProgress | null> {
  const query = new URLSearchParams({ personId, tourKey, pageSize: "1" });
  const { items } = await apiFetch<ApiList<PersonTourProgress>>(
    `/api/person-tour-progress?${query}`,
    { accessToken }
  );
  return items[ 0 ] ?? null;
}

/** Marks a guided tour as completed for the current person. Idempotent — a duplicate is treated as already-done by the caller. */
export async function markTourCompleted(
  accessToken: string,
  personId: string,
  tourKey: string
): Promise<PersonTourProgress> {
  return apiFetch<PersonTourProgress>("/api/person-tour-progress", {
    method: "POST",
    body: { personId, tourKey },
    accessToken,
  });
}

/** Un-marks a completed tour so it auto-plays again ("replay tour"). */
export async function deleteTourProgress(accessToken: string, id: string): Promise<void> {
  await apiFetch<void>(`/api/person-tour-progress/${id}`, {
    method: "DELETE",
    accessToken,
  });
}

/** Adds an additional co-occupant to an existing resident contract (e.g. a tenant's family member). */
export async function addResidentContractOccupant(
  accessToken: string,
  input: AddResidentContractOccupantInput
): Promise<{ occupantId: string }> {
  return apiFetch<{ occupantId: string }>("/api/people/register-resident/occupants", {
    method: "POST",
    body: input,
    accessToken,
  });
}

export async function registerGuard(
  accessToken: string,
  input: RegisterGuardInput
): Promise<{ guardId: string }> {
  return apiFetch<{ guardId: string }>("/api/guards/register", {
    method: "POST",
    body: input,
    accessToken,
  });
}

export async function listGuards(accessToken: string, condominiumId: string): Promise<Guard[]> {
  const query = new URLSearchParams({ condominiumId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<Guard>>(`/api/guards?${query}`, { accessToken });
  return items;
}

export async function getGuard(accessToken: string, id: string): Promise<Guard> {
  return apiFetch<Guard>(`/api/guards/${id}`, { accessToken });
}

export async function updateGuard(
  accessToken: string,
  id: string,
  input: Partial<UpdateGuardInput>
): Promise<Guard> {
  return apiFetch<Guard>(`/api/guards/${id}`, { method: "PATCH", body: input, accessToken });
}

export async function listShiftTemplates(accessToken: string, condominiumId: string): Promise<ShiftTemplate[]> {
  const query = new URLSearchParams({ condominiumId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<ShiftTemplate>>(`/api/shift-templates?${query}`, { accessToken });
  return items;
}

export async function createShiftTemplate(
  accessToken: string,
  input: CreateShiftTemplateInput
): Promise<ShiftTemplate> {
  return apiFetch<ShiftTemplate>("/api/shift-templates", { method: "POST", body: input, accessToken });
}

export async function updateShiftTemplate(
  accessToken: string,
  id: string,
  input: Partial<Omit<CreateShiftTemplateInput, "condominiumId">>
): Promise<ShiftTemplate> {
  return apiFetch<ShiftTemplate>(`/api/shift-templates/${id}`, { method: "PATCH", body: input, accessToken });
}

export async function deleteShiftTemplate(accessToken: string, id: string): Promise<void> {
  await apiFetch<void>(`/api/shift-templates/${id}`, { method: "DELETE", accessToken });
}

export async function listGuardAssignments(accessToken: string, guardId: string): Promise<GuardAssignment[]> {
  const query = new URLSearchParams({ guardId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<GuardAssignment>>(`/api/guard-assignments?${query}`, { accessToken });
  return items;
}

export async function createGuardAssignment(
  accessToken: string,
  input: CreateGuardAssignmentInput
): Promise<GuardAssignment> {
  return apiFetch<GuardAssignment>("/api/guard-assignments", { method: "POST", body: input, accessToken });
}

export async function updateGuardAssignment(
  accessToken: string,
  id: string,
  input: Partial<CreateGuardAssignmentInput>
): Promise<GuardAssignment> {
  return apiFetch<GuardAssignment>(`/api/guard-assignments/${id}`, { method: "PATCH", body: input, accessToken });
}

export async function deleteGuardAssignment(accessToken: string, id: string): Promise<void> {
  await apiFetch<void>(`/api/guard-assignments/${id}`, { method: "DELETE", accessToken });
}

export async function listGuardClockEvents(accessToken: string, guardId: string): Promise<GuardClockEvent[]> {
  const query = new URLSearchParams({ guardId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<GuardClockEvent>>(`/api/guard-clock-events?${query}`, { accessToken });
  return items;
}

export async function createGuardClockEvent(
  accessToken: string,
  input: CreateGuardClockEventInput
): Promise<GuardClockEvent> {
  return apiFetch<GuardClockEvent>("/api/guard-clock-events", { method: "POST", body: input, accessToken });
}

export async function createUnitLabel(
  accessToken: string,
  input: { condominiumId: string; name: string; color?: string }
): Promise<UnitLabel> {
  return apiFetch<UnitLabel>("/api/unit-labels", { method: "POST", body: input, accessToken });
}

export async function updateUnitLabel(
  accessToken: string,
  id: string,
  input: { name?: string; color?: string | null }
): Promise<UnitLabel> {
  return apiFetch<UnitLabel>(`/api/unit-labels/${id}`, { method: "PATCH", body: input, accessToken });
}

export async function deleteUnitLabel(accessToken: string, id: string): Promise<void> {
  await apiFetch<void>(`/api/unit-labels/${id}`, { method: "DELETE", accessToken });
}

/** The labels a unit has, by id. */
export async function getUnitLabelIds(accessToken: string, unitId: string): Promise<string[]> {
  const { labelIds } = await apiFetch<{ labelIds: string[] }>(`/api/units/${unitId}/labels`, { accessToken });
  return labelIds;
}

/** Replaces the unit's labels. An empty list removes them all. */
export async function setUnitLabelIds(accessToken: string, unitId: string, labelIds: string[]): Promise<void> {
  await apiFetch<void>(`/api/units/${unitId}/labels`, { method: "PUT", body: { labelIds }, accessToken });
}

/** Files attached to one contract, payment, request or message. */
export async function listFiles(
  accessToken: string,
  condominiumId: string,
  entityTable: string,
  entityId: string
): Promise<FileItem[]> {
  const query = new URLSearchParams({ entityTable, entityId });
  const { items } = await apiFetch<{ items: FileItem[] }>(`/api/files?${query}`, { accessToken, condominiumId });
  return items;
}

/** Multipart upload. The browser sets the multipart boundary, so no Content-Type is sent here. */
export async function uploadFile(
  accessToken: string,
  condominiumId: string,
  input: { entityTable: string; entityId: string; file: File; fileName?: string }
): Promise<FileItem> {
  const form = new FormData();
  form.set("entityTable", input.entityTable);
  form.set("entityId", input.entityId);
  form.set("file", input.file);
  if (input.fileName) form.set("fileName", input.fileName);
  const res = await fetch(`${API_URL}/api/files`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "X-Condominium-Id": condominiumId },
    body: form,
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const failure = json as ApiFailure | null;
    throw new ApiClientError(normalizeErrorCode(failure?.code, res.status), failure?.error ?? "Request failed", failure?.details, failure?.code);
  }
  return json.data as FileItem;
}

/** A short-lived link to a private file (about 5 minutes). Ask for it each time; don't store it. */
export async function getFileUrl(accessToken: string, condominiumId: string, fileId: string): Promise<{ url: string; expiresIn: number }> {
  return apiFetch<{ url: string; expiresIn: number }>(`/api/files/${fileId}/url`, { accessToken, condominiumId });
}

export async function deleteFile(accessToken: string, condominiumId: string, fileId: string): Promise<void> {
  await apiFetch<void>(`/api/files/${fileId}`, { method: "DELETE", accessToken, condominiumId });
}

/** One ownership link by id: the owner, the unit, and the sale date if sold. */
export async function getOwnerContract(accessToken: string, id: string): Promise<OwnerUnit> {
  return apiFetch<OwnerUnit>(`/api/owner-contracts/${id}`, { accessToken });
}

export async function getResidentContract(accessToken: string, id: string): Promise<ResidentContract> {
  return apiFetch<ResidentContract>(`/api/resident-contracts/${id}`, { accessToken });
}

/** One page of every contract in the condominium. The API scopes it: owners and residents get only their own. */
export async function listCondominiumContracts(
  accessToken: string,
  condominiumId: string,
  page: number
): Promise<ApiList<ContractListItem>> {
  const query = new URLSearchParams({ page: String(page), pageSize: "100" });
  return apiFetch<ApiList<ContractListItem>>(`/api/condominiums/${condominiumId}/contracts?${query}`, {
    accessToken,
    condominiumId,
  });
}

/** Payment reports of the condominium. Residents get their own; the administrator gets all of them. */
export async function listPaymentReports(accessToken: string, condominiumId: string): Promise<PaymentReport[]> {
  const query = new URLSearchParams({ condominiumId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<PaymentReport>>(`/api/payments/reports?${query}`, {
    accessToken,
    condominiumId,
  });
  return items;
}

export async function getInvoice(accessToken: string, id: string): Promise<Invoice> {
  return apiFetch<Invoice>(`/api/invoices/${id}`, { accessToken });
}

/** Where the resident can pay: the condominium's active accounts, with the account number masked. */
export async function listPaymentInstructions(accessToken: string, condominiumId: string): Promise<PaymentInstruction[]> {
  const { items } = await apiFetch<ApiList<PaymentInstruction>>(`/api/payments/condominiums/${condominiumId}/collection/instructions`, {
    accessToken,
    condominiumId,
  });
  return items;
}

/** The resident reports a transfer for an invoice. Attach the receipt next, with POST /api/files. */
export async function createPaymentReport(
  accessToken: string,
  condominiumId: string,
  invoiceId: string,
  input: { amount: number; reference: string; paymentMethod?: string }
): Promise<PaymentReport> {
  return apiFetch<PaymentReport>(`/api/payments/invoices/${invoiceId}/reports`, {
    method: "POST",
    body: input,
    accessToken,
    condominiumId,
  });
}

export async function getCollectionSettings(accessToken: string, condominiumId: string): Promise<CollectionSettings> {
  return apiFetch<CollectionSettings>(`/api/payments/condominiums/${condominiumId}/collection/settings`, { accessToken, condominiumId });
}

export async function updateCollectionSettings(
  accessToken: string,
  condominiumId: string,
  input: Partial<CollectionSettings>
): Promise<CollectionSettings> {
  return apiFetch<CollectionSettings>(`/api/payments/condominiums/${condominiumId}/collection/settings`, {
    method: "PATCH",
    body: input,
    accessToken,
    condominiumId,
  });
}

export async function listCollectionAccounts(accessToken: string, condominiumId: string): Promise<CollectionAccount[]> {
  const query = new URLSearchParams({ condominiumId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<CollectionAccount>>(`/api/payments/collection/accounts?${query}`, {
    accessToken,
    condominiumId,
  });
  return items;
}

export async function createCollectionAccount(
  accessToken: string,
  condominiumId: string,
  input: Omit<CollectionAccount, "id" | "condominiumId" | "isActive" | "sortOrder">
): Promise<CollectionAccount> {
  return apiFetch<CollectionAccount>("/api/payments/collection/accounts", {
    method: "POST",
    body: { ...input, condominiumId },
    accessToken,
    condominiumId,
  });
}

export async function updateCollectionAccount(
  accessToken: string,
  condominiumId: string,
  id: string,
  input: Partial<Omit<CollectionAccount, "id" | "condominiumId">>
): Promise<CollectionAccount> {
  return apiFetch<CollectionAccount>(`/api/payments/collection/accounts/${id}`, {
    method: "PATCH",
    body: input,
    accessToken,
    condominiumId,
  });
}

/** The methods the condominium accepts online. Empty when no account is verified. */
export async function listPaymentMethods(accessToken: string, condominiumId: string): Promise<PaymentMethodOption[]> {
  const { items } = await apiFetch<{ items: PaymentMethodOption[] }>(`/api/payments/condominiums/${condominiumId}/methods`, {
    accessToken,
    condominiumId,
  });
  return items;
}

/** Starts an online payment of an invoice's balance. The key makes a repeated click return the same checkout. */
export async function createCheckout(
  accessToken: string,
  condominiumId: string,
  input: { invoiceId: string; provider: string; method: string },
  idempotencyKey: string
): Promise<{ checkoutUrl: string | null }> {
  return apiFetch<{ checkoutUrl: string | null }>("/api/payments/checkout", {
    method: "POST",
    body: input,
    accessToken,
    condominiumId,
    idempotencyKey,
  });
}

/** The gateway accounts of the condominium, for its administrator. */
export async function listPaymentAccounts(accessToken: string, condominiumId: string): Promise<PaymentAccount[]> {
  const { items } = await apiFetch<{ items: PaymentAccount[] }>(`/api/payments/condominiums/${condominiumId}/accounts`, {
    accessToken,
    condominiumId,
  });
  return items;
}

/** Turns methods on or off for one account. Returns the account as it now is. */
export async function setPaymentAccountMethods(
  accessToken: string,
  condominiumId: string,
  accountId: string,
  methods: Record<string, boolean>
): Promise<PaymentAccount> {
  return apiFetch<PaymentAccount>(`/api/payments/condominiums/${condominiumId}/accounts/${accountId}/methods`, {
    method: "PATCH",
    body: { methods },
    accessToken,
    condominiumId,
  });
}

/** Disconnects an account. Its payment history stays. Returns the account, now disconnected. */
export async function disconnectPaymentAccount(accessToken: string, condominiumId: string, accountId: string): Promise<PaymentAccount> {
  return apiFetch<PaymentAccount>(`/api/payments/condominiums/${condominiumId}/accounts/${accountId}`, {
    method: "DELETE",
    accessToken,
    condominiumId,
  });
}

/** Marks the report paid. The API refuses it until a receipt is attached (409 receipt_required). */
export async function approvePaymentReport(accessToken: string, condominiumId: string, id: string): Promise<void> {
  await apiFetch<void>(`/api/payments/reports/${id}/approve`, { method: "POST", accessToken, condominiumId });
}

/** Rejects the report. The invoice takes the new due date and the resident may report again. */
export async function rejectPaymentReport(
  accessToken: string,
  condominiumId: string,
  id: string,
  input: { reason: string; newDueDate: string }
): Promise<void> {
  await apiFetch<void>(`/api/payments/reports/${id}/reject`, { method: "POST", body: input, accessToken, condominiumId });
}

/** The unit labels of a condominium, base ones included. */
export async function listUnitLabels(accessToken: string, condominiumId: string): Promise<UnitLabel[]> {
  const query = new URLSearchParams({ condominiumId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<UnitLabel>>(`/api/unit-labels?${query}`, { accessToken });
  return items;
}

/** Counts what a batch would do, without creating anything. */
export async function previewBatchInvoices(
  accessToken: string,
  condominiumId: string,
  body: BatchInvoiceBody
): Promise<BatchInvoiceSummary> {
  return apiFetch<BatchInvoiceSummary>(`/api/condominiums/${condominiumId}/invoices/batch/preview`, {
    method: "POST",
    body,
    accessToken,
  });
}

export async function createBatchInvoices(
  accessToken: string,
  condominiumId: string,
  body: BatchInvoiceBody
): Promise<BatchInvoiceSummary> {
  return apiFetch<BatchInvoiceSummary>(`/api/condominiums/${condominiumId}/invoices/batch`, {
    method: "POST",
    body,
    accessToken,
  });
}

/** The permission catalog: every code a role can be given, grouped by module. */
export async function listPermissionCatalog(accessToken: string): Promise<PermissionCatalog> {
  return apiFetch<PermissionCatalog>("/api/permissions", { accessToken });
}

/** The roles of a condominium. Always includes the four system roles. */
export async function listCondominiumRoles(accessToken: string, condominiumId: string): Promise<CondominiumRole[]> {
  const { items } = await apiFetch<ApiList<CondominiumRole>>(`/api/condominiums/${condominiumId}/roles`, { accessToken });
  return items;
}

export async function createCondominiumRole(
  accessToken: string,
  condominiumId: string,
  input: { name: string; baseRole: BaseRole }
): Promise<CondominiumRole> {
  return apiFetch<CondominiumRole>(`/api/condominiums/${condominiumId}/roles`, { method: "POST", body: input, accessToken });
}

export async function updateCondominiumRole(
  accessToken: string,
  condominiumId: string,
  roleId: string,
  input: { name: string }
): Promise<CondominiumRole> {
  return apiFetch<CondominiumRole>(`/api/condominiums/${condominiumId}/roles/${roleId}`, {
    method: "PATCH",
    body: input,
    accessToken,
  });
}

export async function deleteCondominiumRole(accessToken: string, condominiumId: string, roleId: string): Promise<void> {
  await apiFetch<void>(`/api/condominiums/${condominiumId}/roles/${roleId}`, { method: "DELETE", accessToken });
}

/** Replaces the whole permission list of a role. An empty list clears it. */
export async function replaceCondominiumRolePermissions(
  accessToken: string,
  condominiumId: string,
  roleId: string,
  permissions: string[]
): Promise<void> {
  await apiFetch<void>(`/api/condominiums/${condominiumId}/roles/${roleId}/permissions`, {
    method: "PUT",
    body: { permissions },
    accessToken,
  });
}

export async function listRoleAssignments(accessToken: string, condominiumId: string): Promise<RoleAssignment[]> {
  const { items } = await apiFetch<ApiList<RoleAssignment>>(`/api/condominiums/${condominiumId}/role-assignments`, {
    accessToken,
  });
  return items;
}

export async function assignPersonRole(
  accessToken: string,
  condominiumId: string,
  personId: string,
  roleId: string
): Promise<void> {
  await apiFetch<void>(`/api/condominiums/${condominiumId}/people/${personId}/role`, {
    method: "PUT",
    body: { roleId },
    accessToken,
  });
}

/** Returns the person to the system role of their base type. */
export async function removePersonRole(accessToken: string, condominiumId: string, personId: string): Promise<void> {
  await apiFetch<void>(`/api/condominiums/${condominiumId}/people/${personId}/role`, {
    method: "DELETE",
    accessToken,
  });
}
