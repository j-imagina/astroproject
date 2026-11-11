// Codes from Backend APi
export type ApiErrorCode =
  | "BAD_REQUEST"
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "DUPLICATE_ENTRY"
  | "BUSINESS_RULE_VIOLATION"
  | "INTERNAL_ERROR"
  | "MODULE_DISABLED"
  | "RESIDENT_ALREADY_ACTIVE"
  | "OWNERSHIP_ALREADY_ACTIVE"
  | "PARKING_SPOT_OCCUPIED"
  | "DUPLICATE_INVOICE_PERIOD"
  | "PERSON_ALREADY_GUARD"
  | "DOCUMENT_ALREADY_REGISTERED"
  | "FILE_TOO_LARGE"
  | "FILE_TYPE_NOT_ALLOWED"
  | "FILE_EMPTY"
  | "FILE_REQUIRED"
  | "FILE_NAME_TOO_LONG"
  | "FILE_CONTENT_MISMATCH"
  | "FILE_ACCESS_DENIED"
  | "FILE_NOT_FOUND"
  | "FILE_STORAGE_FAILED"
  | "FILE_STORAGE_NOT_CONFIGURED"
  | "EMAIL_ALREADY_REGISTERED"
  | "RESIDENT_ALREADY_ACTIVE_IN_CONDOMINIUM"
  | "ROUTE_NOT_FOUND"
  | "condominium_country_immutable";

/** Mirrors the response envelope every endpoint in the API returns (see habitapp/api README). */
export type ApiSuccess<T> = { success: true; data: T };
export type ApiFailure = { success: false; code: ApiErrorCode; error: string; details?: unknown };
export type ApiResult<T> = ApiSuccess<T> | ApiFailure;

/** Thrown by src/lib/auth/api.ts so callers can switch on the same codes the real API sends. */
export class ApiClientError extends Error {
  readonly code: ApiErrorCode;
  readonly details?: unknown;
  /** The original code returned by the API, retained for logs and diagnostics. */
  readonly rawCode?: string;

  constructor(code: ApiErrorCode, message: string, details?: unknown, rawCode?: string) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.details = details;
    this.rawCode = rawCode;
  }
}

/** Shape of `details` on a VALIDATION_ERROR failure — matches Zod's `ZodError.flatten()`. */
export type ValidationErrorDetails = {
  formErrors: string[];
  fieldErrors: Record<string, string[]>;
};

/** Shape of POST /api/auth/login and POST /api/auth/refresh responses. */
export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user?: { id?: string; email?: string };
};

/** Shape of GET /api/auth/me. */
export type AuthUser = {
  id: string;
  email?: string;
  person: {
    id: string;
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    documentTypeId: string;
    documentNumber: string;
  } | null;
  /** Platform-wide operator (super_admins table) — sees/manages every condominium, not just their own spaces. */
  isSuperAdmin: boolean;
};

/** Role resolved by GET /api/auth/me/permissions for one specific space. */
export type PermissionRole = "super_admin" | "admin" | "guard" | "owner" | "resident" | "none";

export type ModuleActions = { create: boolean; read: boolean; update: boolean; delete: boolean };

/**
 * UI-gating hint only (mirrors the backend's static permissions.config.ts) —
 * real authorization is still RLS. `resident`/`owner` actions mean "for
 * their own unit"; this can't express per-row scope, only "can this role
 * do this at all".
 */
export type Permissions = { role: PermissionRole; modules: Record<string, ModuleActions> };

/**
 * A super_admin's view of one condominium administrator ("client" of the
 * platform) — aggregated client-side from the per-condominium people
 * directory (role=admin), since there's no single "every admin on the
 * platform" endpoint. One admin can run several condominiums.
 */
export type PlatformAdmin = {
  personId: string;
  name: string;
  email?: string;
  phone?: string;
  documentNumber?: string;
  condominiums: { id: string; name: string }[];
};

/** Shape of a row from GET /api/reports/condominium-summary/:condominiumId — vw_condominium_summary. */
export type CondominiumSummary = {
  condominiumId: string;
  name: string;
  location: string;
  areaM2?: number;
  towerCount: number;
  commonAreaCount: number;
  unitCount: number;
  residentCount: number;
  vehicleCount: number;
  petCount: number;
};

export type LoginInput = { email: string; password: string };

/** Tri-state result of GET /api/people/claimable — see fn_is_document_claimable. */
export type ClaimableCode = "CLAIMABLE" | "ALREADY_CLAIMED" | "NOT_FOUND";

/** Shape of POST /api/auth/register — see habitapp/api src/modules/cms/auth/auth.schemas.ts. */
export type RegisterInput = {
  email: string;
  password: string;
  documentTypeId: string;
  documentNumber: string;
  firstName: string;
  lastName: string;
  phone?: string;
  /**
   * True only for someone starting their own condominium from scratch (a founding
   * admin) — everyone else must already have a `people` row created by their
   * condominium's admin before they can sign up. The public /admin/register page
   * only ever sends `true`; the invited-person activation flow is a separate,
   * not-yet-built page.
   */
  isFoundingAdmin: boolean;
};

/** Shape of a row from GET /api/document-types. */
export type DocumentType = {
  id: string;
  countryId: string;
  code?: string;
  name: string;
};

export type RequestPasswordResetInput = { email: string };

/** Shape of POST /api/auth/reset-password — tokenHash is Supabase's recovery `token_hash`. */
export type ResetPasswordInput = { tokenHash: string; password: string };

/** One row of GET /api/auth/me/spaces — the "admin of" list. */
export type AdminSpace = {
  condominiumId: string;
  condominiumName: string;
  condominiumLocation?: string;
};

/** One row of GET /api/auth/me/spaces — the "owner of" / "resident of" lists. */
export type UnitSpace = {
  unitId: string;
  unitNumber: string;
  towerName: string;
  condominiumId: string;
  condominiumName: string;
};

/**
 * Shape of GET /api/auth/me/spaces — every workspace (condominium admin panel,
 * or unit as owner/resident/guard) the authenticated person has a role in. Used
 * to drive the post-login workspace switcher: no session-level "role", just a
 * list of concrete spaces to pick from (or skip straight in if there's only one).
 */
export type MySpaces = {
  adminOf: AdminSpace[];
  ownerOf: UnitSpace[];
  residentOf: UnitSpace[];
  guardOf: AdminSpace[];
};

/** "platform" is a synthetic space — not a real condominium/unit — offered only to a super_admin as "use the platform-wide tools instead of a specific condominium". */
export type SpaceRole = "admin" | "owner" | "resident" | "guard" | "platform";

/**
 * The single space the user picked from {@link MySpaces} — stored in a cookie
 * (see session.ts) so it survives navigation without re-fetching /me/spaces.
 * `id` is the condominiumId for admin/guard spaces, or the unitId for owner/
 * resident spaces, matching whichever list in MySpaces it was picked from.
 */
export type ActiveSpace = {
  role: SpaceRole;
  id: string;
  condominiumId: string;
  label: string;
};

/** Shape of a row from GET /api/condominiums/:id. */
export type Condominium = {
  id: string;
  countryId: string;
  name: string;
  location: string;
  areaM2?: number;
  /** Set from the map location. Both or neither. */
  latitude?: number | null;
  longitude?: number | null;
  isActive?: boolean;
  createdAt?: string;
};

/** Shape of a row from GET /api/countries. */
export type Country = {
  id: string;
  isoCode: string;
  name: string;
  callingCode?: string | null;
  flagSvgUrl?: string | null;
};

/** Body of POST /api/condominiums. */
export type CreateCondominiumInput = {
  countryId: string;
  createdBy: string;
  name: string;
  location: string;
  areaM2?: number;
  latitude?: number;
  longitude?: number;
};

/** Body of PATCH /api/condominiums/:id — only the fields sent are changed. */
export type UpdateCondominiumInput = Partial<
  Pick<Condominium, "name" | "location" | "areaM2" | "isActive" | "latitude" | "longitude">
>;

/** Shape of a row from GET /api/condominiums/:id/settings — every module defaults to enabled when the row is missing. */
export type CondominiumSettings = {
  condominiumId: string;
  petsEnabled: boolean;
  vehiclesEnabled: boolean;
  vehicleAccessEnabled: boolean;
  parkingEnabled: boolean;
  commonAreasEnabled: boolean;
  supportTicketsEnabled: boolean;
  visitorsEnabled: boolean;
  /** Clock format for times shown to people: 12 or 24 hours. */
  formatClock: 12 | 24;
  /** Language code from GET /api/languages, e.g. "es". */
  language: string;
  updatedAt: string;
};

/** Row from GET /api/languages. The list is public. */
export type Language = {
  code: string;
  name: string;
  createdAt: string;
};

/** Body of PATCH /api/condominiums/:id/settings — every field optional, only send what changed from the default (all-enabled). */
export type UpdateCondominiumSettingsInput = Partial<Omit<CondominiumSettings, "condominiumId" | "updatedAt">>;

/**
 * Module toggle keys the create-condominium form can turn off — mirrors
 * condominium_settings' boolean columns. Lives here (not actions.ts) because
 * a "use server" file may only export async functions — a plain const like
 * this breaks the whole module's server-action boundary.
 */
export const CONDOMINIUM_MODULE_KEYS = [
  "petsEnabled",
  "vehiclesEnabled",
  "vehicleAccessEnabled",
  "parkingEnabled",
  "commonAreasEnabled",
  "supportTicketsEnabled",
  "visitorsEnabled",
] as const;

/** Shape of a row from GET /api/person-tour-progress?personId=&tourKey=. */
export type PersonTourProgress = {
  id: string;
  personId: string;
  tourKey: string;
  completedAt: string;
};

/** Shape of a row from GET /api/towers. */
export type Tower = {
  id: string;
  condominiumId: string;
  name: string;
  floorCount?: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateTowerInput = {
  condominiumId: string;
  name: string;
  floorCount?: number;
};

/** Shape of a row from GET /api/units. */
export type Unit = {
  id: string;
  towerId: string;
  floor: number;
  number: string;
  unitTypeId: string;
  areaM2?: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateUnitInput = {
  towerId: string;
  floor: number;
  number: string;
  unitTypeId: string;
  areaM2?: number;
};

/** Shape of a row from GET /api/unit-types. */
export type UnitType = {
  id: string;
  condominiumId: string;
  code?: string;
  name: string;
  isActive?: boolean;
};

/** Shape of a row from GET /api/pet-types. Per-condominium catalog (dog/cat/other, seeded by default). */
export type PetType = {
  id: string;
  condominiumId: string;
  code?: string;
  name: string;
  isActive?: boolean;
};

export type CreatePetTypeInput = {
  condominiumId: string;
  name: string;
  code?: string;
  isActive?: boolean;
};

/** Shape of a row from GET /api/pets. */
export type Pet = {
  id: string;
  name: string;
  petTypeId?: string;
  responsiblePersonId: string;
  unitId?: string;
};

export type CreatePetInput = {
  name: string;
  petTypeId?: string;
  responsiblePersonId: string;
  unitId?: string;
};

/** Shape of a row from GET /api/parking-spots. Belongs to the condominium, assigned to a unit — not to a person. */
export type ParkingSpot = {
  id: string;
  condominiumId: string;
  number: string;
  unitId?: string;
  areaM2?: number;
};

export type CreateParkingSpotInput = {
  condominiumId: string;
  number: string;
  unitId?: string;
  areaM2?: number;
};

/** Shape of a row from GET /api/vehicles. */
export type Vehicle = {
  id: string;
  licensePlate: string;
  parkingSpotId?: string;
  responsiblePersonId: string;
  unitId?: string;
  isInsideCondominium?: boolean;
};

export type CreateVehicleInput = {
  condominiumId: string;
  licensePlate: string;
  parkingSpotId?: string;
  responsiblePersonId: string;
  unitId?: string;
  isInsideCondominium?: boolean;
};

/** Shape of a row from GET /api/reports/unit-occupancy — vw_unit_occupancy. */
export type UnitOccupancy = {
  unitId: string;
  number: string;
  towerId: string;
  personId?: string;
  firstName?: string;
  lastName?: string;
  moveInDate?: string;
  isVacant: boolean;
};

export type AccountStatus = "current" | "pending" | "overdue";

/** Shape of a row from GET /api/reports/unit-account-status — vw_unit_account_status. */
export type UnitAccountStatus = {
  unitId: string;
  towerId: string;
  number: string;
  unitTypeId: string;
  unitTypeName: string;
  accountStatus: AccountStatus;
  totalInvoiced: number;
  totalPaid: number;
};

/** Shape of a row from GET /api/people/:id. */
export type Person = {
  id: string;
  documentTypeId?: string;
  documentNumber?: string;
  firstName: string;
  lastName: string;
  phone?: string;
  email?: string;
  hasProfileImage?: boolean;
};

export type UpdatePersonInput = {
  documentTypeId?: string;
  documentNumber?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
};

export type PersonRole = "owner" | "resident" | "guard" | "admin";

/** Shape of a row from GET /api/reports/people-directory/:condominiumId — vw_people_directory. One row per (person, role). */
export type PersonDirectoryEntry = {
  personId: string;
  firstName: string;
  lastName: string;
  documentTypeId?: string;
  documentNumber?: string;
  email?: string;
  phone?: string;
  role: PersonRole;
  condominiumId: string;
  unitId?: string;
  unitNumber?: string;
  towerName?: string;
  roleSince?: string;
};

/** Body of POST /api/people/register-owner. */
export type RegisterOwnerInput = {
  unitId: string;
  documentTypeId: string;
  documentNumber: string;
  firstName: string;
  lastName: string;
  phone?: string;
  email?: string;
};

/** Body of POST /api/people/register-resident — creates the contract and its primary occupant together. */
export type RegisterResidentInput = {
  unitId: string;
  documentTypeId: string;
  documentNumber: string;
  firstName: string;
  lastName: string;
  phone?: string;
  email?: string;
  isMinor?: boolean;
  startDate?: string;
  endDate?: string;
  autoRenew?: boolean;
  renewalTermMonths?: number;
};

/** Body of POST /api/people/register-resident/occupants — adds another occupant to an existing contract. */
export type AddResidentContractOccupantInput = {
  residentContractId: string;
  documentTypeId: string;
  documentNumber: string;
  firstName: string;
  lastName: string;
  phone?: string;
  email?: string;
  isMinor?: boolean;
  isPrimary?: boolean;
};

/** Body of POST /api/guards/register. */
export type RegisterGuardInput = {
  condominiumId: string;
  documentTypeId: string;
  documentNumber: string;
  firstName: string;
  lastName: string;
  phone?: string;
  email?: string;
};

/** Shape of a row from GET /api/guards. */
export type Guard = {
  id: string;
  personId: string;
  condominiumId: string;
  isActive?: boolean;
};

export type UpdateGuardInput = {
  isActive?: boolean;
};

/** Row from GET /api/shift-templates: a named shift a condominium uses, e.g. "Morning". Times are "HH:MM"; an end before the start runs past midnight. */
export type ShiftTemplate = {
  id: string;
  condominiumId: string;
  name: string;
  startTime: string;
  endTime: string;
};

export type CreateShiftTemplateInput = {
  condominiumId: string;
  name: string;
  startTime: string;
  endTime: string;
};

/** Row from GET /api/guard-assignments: a guard works a shift template for a range of dates, inclusive. Dates are "YYYY-MM-DD". */
export type GuardAssignment = {
  id: string;
  guardId: string;
  shiftTemplateId: string;
  startsOn: string;
  endsOn: string;
  notes?: string | null;
};

export type CreateGuardAssignmentInput = {
  guardId: string;
  shiftTemplateId: string;
  startsOn: string;
  endsOn: string;
  notes?: string;
};

export type GuardClockEventType = "in" | "out";

/** Row from GET /api/guard-clock-events. Append-only; the latest event says whether the guard is on duty. */
export type GuardClockEvent = {
  id: string;
  guardId: string;
  assignmentId?: string | null;
  eventType: GuardClockEventType;
  occurredAt: string;
  createdAt: string;
};

export type CreateGuardClockEventInput = {
  guardId: string;
  assignmentId?: string;
  eventType: GuardClockEventType;
  occurredAt: string;
};

/** Shape of a row from GET /api/resident-contracts?unitId=... */
export type ResidentContract = {
  id: string;
  unitId: string;
  startDate: string;
  endDate?: string;
  autoRenew: boolean;
  renewalTermMonths?: number;
  lastRenewedAt?: string;
  actualEndDate?: string;
  createdAt: string;
  updatedAt: string;
};

/** Shape of a row from GET /api/resident-contracts/occupants?residentContractId=... */
export type ResidentContractOccupant = {
  id: string;
  residentContractId: string;
  personId: string;
  isPrimary: boolean;
  isMinor: boolean;
  createdAt: string;
};

/** Shape of a row from GET /api/owners/:id. */
export type Owner = {
  id: string;
  personId: string;
  /** True only for the one synthetic "management" owner every condominium gets automatically — not a real person. */
  isPlaceholder?: boolean;
};

/** Shape of a row from GET /api/owner-contracts?unitId=... (the ownership link between an owner and a unit). */
export type OwnerUnit = {
  id: string;
  ownerId: string;
  unitId: string;
  acquiredOn?: string;
  soldOn?: string;
};

export type InvoiceStatus = "pending" | "paid" | "overdue" | "partial_payment" | "voided";

export type InvoiceSummary = {
  totals: { count: number; invoiced: number; collected: number };
  byStatus: { status: InvoiceStatus; count: number; amount: number }[];
  monthly: { billingPeriod: string; count: number; invoiced: number; collected: number }[];
};

/** Shape of a row from GET /api/invoices?unitId=... */
export type Invoice = {
  id: string;
  condominiumId: string;
  unitId: string;
  ownerId: string;
  invoiceTypeId: string;
  description: string;
  billingPeriod: string;
  amount: number;
  issuedOn?: string;
  dueOn: string;
  status: InvoiceStatus;
  createdAt: string;
};

export type PaymentMethod = "cash" | "bank_transfer" | "card" | "pse";

/** Shape of a row from GET /api/payments?invoiceId=... */
export type Payment = {
  id: string;
  invoiceId: string;
  amount: number;
  paidAt?: string;
  paymentMethod?: PaymentMethod;
  reference?: string;
};

/** Shape of a row from GET /api/invoice-types?condominiumId=... Per-condominium catalog of charge types. */
export type InvoiceType = {
  id: string;
  condominiumId: string;
  code?: string | null;
  name: string;
  isActive: boolean;
};

export type CreateInvoiceInput = {
  unitId: string;
  ownerId: string;
  invoiceTypeId: string;
  description: string;
  /** First day of the billed month, "YYYY-MM-DD". */
  billingPeriod: string;
  amount: number;
  issuedOn?: string;
  dueOn: string;
  status?: InvoiceStatus;
};

export type CreatePaymentInput = {
  invoiceId: string;
  amount: number;
  paidAt?: string;
  paymentMethod?: PaymentMethod;
  reference?: string;
};

/** Shape of a row from GET /api/common-areas?condominiumId=... */
export type CommonArea = {
  id: string;
  condominiumId: string;
  name: string;
  description?: string;
  opensAt?: string;
  closesAt?: string;
  requiresReservation?: boolean;
  requiresExtraFee?: boolean;
  reservationFee?: number;
};

export type CreateCommonAreaInput = {
  condominiumId: string;
  name: string;
  description?: string;
  opensAt?: string;
  closesAt?: string;
  requiresReservation?: boolean;
  requiresExtraFee?: boolean;
  reservationFee?: number;
};

export type ReservationStatus = "reserved" | "cancelled" | "completed" | "no_show";

/** Shape of a row from GET /api/reservations?personId=... */
export type CommonAreaReservation = {
  id: string;
  commonAreaId: string;
  personId: string;
  reservationDate: string;
  startTime: string;
  endTime: string;
  status: ReservationStatus;
  fee?: number;
};

export type CreateReservationInput = {
  commonAreaId: string;
  personId: string;
  reservationDate: string;
  startTime: string;
  endTime: string;
  status?: ReservationStatus;
  fee?: number;
};

/** Shape of a row from GET /api/common-areas/:id/availability?date=... — a busy time range, no personal data. */
export type AvailabilitySlot = {
  startTime: string;
  endTime: string;
};

export type TicketType = "request" | "complaint" | "claim" | "suggestion" | "compliment";
export type TicketStatus = "open" | "in_progress" | "resolved" | "closed";

/** Shape of a row from GET /api/support-tickets?personId=... — a PQRS filed by a resident/owner. */
export type SupportTicket = {
  id: string;
  personId: string;
  unitId?: string;
  ticketType: TicketType;
  subject: string;
  description: string;
  status: TicketStatus;
  createdAt: string;
};

export type CreateSupportTicketInput = {
  personId: string;
  unitId?: string;
  ticketType?: TicketType;
  subject: string;
  description: string;
};

export type MessageAuthorType = "resident" | "owner" | "administration";

/** Shape of a row from GET /api/support-messages?ticketId=... — one entry in a ticket's reply thread. */
export type SupportMessage = {
  id: string;
  ticketId: string;
  authorPersonId?: string;
  authorType: MessageAuthorType;
  message: string;
  createdAt: string;
};

export type CreateSupportMessageInput = {
  ticketId: string;
  authorPersonId?: string;
  authorType: MessageAuthorType;
  message: string;
};

/** Base role a custom role is built from. Each condominium also has one system role per base role. */
/** A unit label, e.g. VIP or Etapa 1. Each condominium starts with ten base labels that can't be renamed or deleted. */
export type UnitLabel = {
  id: string;
  condominiumId: string;
  name: string;
  isBase: boolean;
  /** Stable key for system labels (e.g. "in_construction"). Null for labels the admin wrote. */
  code: string | null;
  /** "#rrggbb", lowercase. */
  color: string;
};

/** Who a batch invoice is for. */
export type BatchInvoiceTarget =
  | { type: "all" }
  | { type: "tower"; towerIds: string[] }
  | { type: "unitType"; unitTypeIds: string[] }
  | { type: "label"; labelIds: string[] }
  | { type: "units"; unitIds: string[] };

export type BatchInvoiceBody = {
  invoiceTypeId: string;
  description: string;
  billingPeriod: string;
  amount: number;
  dueOn: string;
  target: BatchInvoiceTarget;
  excludeLabelIds?: string[];
};

/** Result of a batch run. `skipped` counts units by reason. `wouldCreate` is set by the preview. */
export type BatchInvoiceSummary = {
  created: number;
  wouldCreate: number;
  skipped: Record<string, number>;
  failed: { unitId: string; message: string }[];
};

export type BaseRole = "admin" | "guard" | "owner" | "resident";

/** One row of GET /api/permissions, e.g. code "invoices.read". */
export type PermissionCatalogItem = {
  code: string;
  module: string;
  action: "create" | "read" | "update" | "delete";
  description: string;
};

/** GET /api/permissions: every permission, and the ones each base role may hold. */
export type PermissionCatalog = {
  items: PermissionCatalogItem[];
  availableByBaseRole: Record<BaseRole, string[]>;
};

/** A role of one condominium. System roles (isSystem) can't be renamed or deleted. */
export type CondominiumRole = {
  id: string;
  condominiumId: string;
  baseRole: BaseRole;
  name: string;
  isSystem: boolean;
  /** Permissions the role holds. */
  permissions: string[];
  /** The ceiling: the most this role may hold, set by its base type. */
  availablePermissions: string[];
  createdAt: string;
  updatedAt: string;
};

/** An explicit role given to a person. People without one have the system role of their base type. */
export type RoleAssignment = {
  personId: string;
  condominiumId: string;
  roleId: string;
  createdAt: string;
};

/** A file attached to a contract, payment, request or message. Private: open it with a fresh link from GET /api/files/{id}/url. */
export type FileItem = {
  id: string;
  condominiumId: string;
  entityTable: string;
  entityId: string;
  /** Cleaned name sent on upload, or null. */
  fileName: string | null;
  mimeType: string;
  sizeBytes: number;
  isPrivate: boolean;
  uploadedBy: string | null;
  createdAt: string;
};

/** One row of GET /api/condominiums/{id}/contracts. `personName` is the main owner or the main resident. */
export type ContractListItem = {
  id: string;
  kind: "owner" | "resident";
  unitId: string;
  unitNumber: string;
  towerId: string;
  towerName: string;
  startDate: string;
  endDate: string | null;
  active: boolean;
  personId: string | null;
  personName: string | null;
};

/** A transfer a resident reported for an invoice. Rows are never overwritten: a rejected report stays. */
export type PaymentReport = {
  id: string;
  invoiceId: string;
  condominiumId: string;
  reportedBy: string;
  amount: number;
  status: "pending_review" | "approved" | "auto_approved" | "rejected";
  origin: "automatic" | "administrator" | null;
  reportedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  newDueDate: string | null;
  reference: string;
  paymentMethod: string | null;
  createdAt: string;
};

/** Where a resident can pay, from GET /api/payments/condominiums/{id}/collection/instructions. The account number is masked. */
export type PaymentInstruction = {
  id: string;
  kind: "bank_account" | "digital_wallet" | "other";
  name: string;
  holderName: string;
  maskedAccount: string;
  instructions: string | null;
  sortOrder: number;
};

/** The condominium's collection switches. Only the administrator reads and changes them. */
export type CollectionSettings = {
  automatedPaymentsEnabled: boolean;
  receiptsTrusted: boolean;
};

/** A bank account, wallet or other place residents can pay into. Deactivated accounts are kept, not deleted. */
export type CollectionAccount = {
  id: string;
  condominiumId: string;
  kind: "bank_account" | "digital_wallet" | "other";
  name: string;
  holderName: string;
  accountNumber: string;
  instructions: string | null;
  isActive: boolean;
  sortOrder: number;
};

/** A verified payment account of the condominium and the methods it accepts, from GET /api/payments/condominiums/{id}/methods. Production only. */
export type PaymentMethodOption = {
  provider: string;
  environment: "production";
  methods: string[];
};

/** A gateway account of the condominium, for its administrator. Credentials never appear here: `maskedCredential` is the last four characters of the public identifier. */
export type PaymentAccount = {
  id: string;
  provider: string;
  environment: "sandbox" | "production";
  verified: boolean;
  connectedAt: string | null;
  methods: { code: string; name: string; enabled: boolean }[];
  credential: { connected: boolean; maskedCredential: string | null };
};
