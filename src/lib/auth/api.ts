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
  type Payment,
  type CommonArea,
  type CommonAreaReservation,
  type PersonDirectoryEntry,
  type PersonRole,
  type RegisterOwnerInput,
  type RegisterResidentInput,
  type AddResidentContractOccupantInput,
  type RegisterGuardInput,
  type Condominium,
  type Country,
  type CreateCondominiumInput,
  type CondominiumSettings,
  type UpdateCondominiumSettingsInput,
  type ClaimableCode,
  type PersonTourProgress,
} from "./types";

/**
 * Real calls to the habitapp/api Express backend. This file is "server-only"
 * and must only ever be imported from server-only code (Server Actions/
 * Components), never a client component — it's what makes this a BFF layer
 * rather than the browser talking to the API directly. `API_URL` comes from
 * .env.local.
 */

const API_URL = process.env.API_URL ?? "http://localhost:4000";

async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; accessToken?: string } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (options.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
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
    const code: ApiErrorCode = failure?.code ?? "INTERNAL_ERROR";
    throw new ApiClientError(code, failure?.error ?? "Request failed", failure?.details);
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

/** Shape of the paginated list envelope every createCrudRouter list route returns. */
type ApiList<T> = { items: T[]; pagination: { page: number; pageSize: number; total: number } };

export async function listDocumentTypes(countryId?: string): Promise<DocumentType[]> {
  const query = countryId ? `?${new URLSearchParams({ countryId })}` : "";
  const { items } = await apiFetch<ApiList<DocumentType>>(`/api/document-types${query}`);
  return items;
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
  const { items } = await apiFetch<ApiList<Country>>("/api/countries?pageSize=100");
  return items;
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

export async function listUnitTypes(accessToken: string, condominiumId: string): Promise<UnitType[]> {
  const query = new URLSearchParams({ condominiumId, pageSize: "100" });
  const { items } = await apiFetch<ApiList<UnitType>>(`/api/unit-types?${query}`, { accessToken });
  return items;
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
  const { items } = await apiFetch<ApiList<OwnerUnit>>(`/api/owner-units?${query}`, {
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
  return apiFetch<OwnerUnit>(`/api/owner-units/${ownerUnitId}`, {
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
