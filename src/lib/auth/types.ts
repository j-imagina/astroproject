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
  | "ROUTE_NOT_FOUND";

/** Mirrors the response envelope every endpoint in the API returns (see habitapp/api README). */
export type ApiSuccess<T> = { success: true; data: T };
export type ApiFailure = { success: false; code: ApiErrorCode; error: string; details?: unknown };
export type ApiResult<T> = ApiSuccess<T> | ApiFailure;

/** Thrown by src/lib/auth/api.ts so callers can switch on the same codes the real API sends. */
export class ApiClientError extends Error {
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
  }
}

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
};

export type LoginInput = { email: string; password: string };
