"use server";

import { isPlatformSpace } from "./access";
import { redirect } from "@/i18n/navigation";
import { parseCoordinates } from "@/lib/geo/coordinates";
import {
  login as apiLogin,
  register as apiRegister,
  requestPasswordReset as apiRequestPasswordReset,
  resetPassword as apiResetPassword,
  checkClaimable as apiCheckClaimable,
  createCondominium as apiCreateCondominium,
  updateCondominiumSettings as apiUpdateCondominiumSettings,
  getTourProgress as apiGetTourProgress,
  markTourCompleted as apiMarkTourCompleted,
  deleteTourProgress as apiDeleteTourProgress,
} from "./api";
import {
  clearActiveSpaceCookie,
  createSessionCookie,
  deleteSessionCookie,
  getSessionCookie,
  setActiveSpaceCookie,
} from "./session";
import { getCurrentUser } from "./dal";
import { safeAdminReturnTo } from "./return-to";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  checkClaimableSchema,
  claimProfileSchema,
  createCondominiumSchema,
} from "./validation";
import {
  ApiClientError,
  type ApiErrorCode,
  type ActiveSpace,
  type ClaimableCode,
  CONDOMINIUM_MODULE_KEYS,
} from "./types";
import type { Locale } from "@/i18n/routing";

export type LoginFormState = { error?: ApiErrorCode } | undefined;

export async function loginAction(
  locale: Locale,
  returnTo: string | undefined,
  _prevState: LoginFormState,
  formData: FormData
): Promise<LoginFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR" };
  }

  let session;
  try {
    session = await apiLogin(parsed.data);
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }

  await createSessionCookie(session);
  redirect({ href: safeAdminReturnTo(returnTo) ?? "/admin", locale });
}

export async function logoutAction(locale: Locale) {
  await deleteSessionCookie();
  redirect({ href: "/admin/login", locale });
}

export async function selectSpaceAction(locale: Locale, space: ActiveSpace) {
  await setActiveSpaceCookie(space);
  redirect({ href: isPlatformSpace(space) ? "/admin/condominiums" : "/admin", locale });
}

export async function switchSpaceAction(locale: Locale) {
  await clearActiveSpaceCookie();
  redirect({ href: "/admin/spaces", locale });
}

export type RegisterFormState = { error?: ApiErrorCode } | undefined;

export async function registerAction(
  locale: Locale,
  _prevState: RegisterFormState,
  formData: FormData
): Promise<RegisterFormState> {
  const parsed = registerSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    documentTypeId: formData.get("documentTypeId"),
    documentNumber: formData.get("documentNumber"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR" };
  }

  let session;
  try {
    session = await apiRegister({ ...parsed.data, isFoundingAdmin: true });
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }

  await createSessionCookie(session);
  redirect({ href: "/admin", locale });
}

export type CheckClaimableResult = { error?: ApiErrorCode; code?: ClaimableCode };

/** Step 1 of the "complete your profile" flow — is this document pre-registered and unclaimed? */
export async function checkClaimableAction(formData: FormData): Promise<CheckClaimableResult> {
  const parsed = checkClaimableSchema.safeParse({
    documentTypeId: formData.get("documentTypeId"),
    documentNumber: formData.get("documentNumber"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR" };
  }

  try {
    const code = await apiCheckClaimable(parsed.data.documentTypeId, parsed.data.documentNumber);
    return { code };
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }
}

export type ClaimProfileFormState = { error?: ApiErrorCode } | undefined;

/**
 * Step 2 — links this new login to the pre-registered profile via
 * fn_claim_person_profile (isFoundingAdmin: false, so it never creates a
 * brand-new person or condominium — only ever links an existing stub).
 */
export async function claimProfileAction(
  locale: Locale,
  documentTypeId: string,
  documentNumber: string,
  _prevState: ClaimProfileFormState,
  formData: FormData
): Promise<ClaimProfileFormState> {
  const parsed = claimProfileSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    phone: formData.get("phone") || undefined,
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR" };
  }

  let session;
  try {
    session = await apiRegister({
      ...parsed.data,
      documentTypeId,
      documentNumber,
      isFoundingAdmin: false,
    });
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }

  await createSessionCookie(session);
  redirect({ href: "/admin", locale });
}

export type ForgotPasswordFormState =
  | { error?: ApiErrorCode; success?: boolean }
  | undefined;

export async function forgotPasswordAction(
  _locale: Locale,
  _prevState: ForgotPasswordFormState,
  formData: FormData
): Promise<ForgotPasswordFormState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR" };
  }

  try {
    await apiRequestPasswordReset(parsed.data);
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }

  return { success: true };
}

export type CreateCondominiumResult = { error?: ApiErrorCode } | undefined;

/**
 * Creates the founding admin's first condominium and immediately makes it
 * the active space, so they land straight in its (now no-longer-empty)
 * dashboard — no separate "pick a space" step needed for a single condo.
 * Every module is created enabled by the backend; disabling one costs a
 * follow-up PATCH to /condominiums/:id/settings (there's no way to seed
 * non-default toggles at creation time).
 */
export async function createCondominiumAction(
  locale: Locale,
  formData: FormData
): Promise<CreateCondominiumResult> {
  const parsed = createCondominiumSchema.safeParse({
    name: formData.get("name"),
    location: formData.get("location"),
    countryId: formData.get("countryId"),
    areaM2: formData.get("areaM2"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR" };
  }

  const session = await getSessionCookie();
  if (!session) {
    return { error: "UNAUTHORIZED" };
  }

  const user = await getCurrentUser();
  if (!user?.person) {
    return { error: "UNAUTHORIZED" };
  }

  // Only modules the admin explicitly turned off need a PATCH — the backend
  // already defaults every column to true, so omit anything left enabled.
  const disabledModules = CONDOMINIUM_MODULE_KEYS.filter((key) => formData.get(key) === "false");

  try {
    const { condominiumId } = await apiCreateCondominium(session.accessToken, {
      countryId: parsed.data.countryId,
      createdBy: user.person.id,
      name: parsed.data.name,
      location: parsed.data.location,
      areaM2: parsed.data.areaM2,
      ...parseCoordinates(formData),
    });

    if (disabledModules.length > 0) {
      const settingsPatch = Object.fromEntries(disabledModules.map((key) => [ key, false ]));
      await apiUpdateCondominiumSettings(session.accessToken, condominiumId, settingsPatch);
    }

    await setActiveSpaceCookie({
      role: "admin",
      id: condominiumId,
      condominiumId,
      label: parsed.data.name,
    });
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }

  redirect({ href: "/admin", locale });
}

export type ResetPasswordFormState = { error?: ApiErrorCode } | undefined;

export async function resetPasswordAction(
  locale: Locale,
  tokenHash: string,
  _prevState: ResetPasswordFormState,
  formData: FormData
): Promise<ResetPasswordFormState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { error: "VALIDATION_ERROR" };
  }

  try {
    await apiResetPassword({ tokenHash, password: parsed.data.password });
  } catch (err) {
    const code = err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
    return { error: code };
  }

  redirect({ href: "/admin/login", locale });
}

/**
 * Marks a guided tour as completed for the current person so it won't
 * auto-play again. Best-effort — a DUPLICATE_ENTRY (already marked, e.g. a
 * race between two tabs) is treated as success, not an error.
 */
export async function completeTourAction(tourKey: string): Promise<void> {
  const session = await getSessionCookie();
  const user = await getCurrentUser();
  if (!session || !user?.person) return;

  try {
    await apiMarkTourCompleted(session.accessToken, user.person.id, tourKey);
  } catch (err) {
    if (err instanceof ApiClientError && err.code === "DUPLICATE_ENTRY") return;
  }
}

/** Un-marks a completed tour so it auto-plays again ("replay tour"). */
export async function replayTourAction(tourKey: string): Promise<void> {
  const session = await getSessionCookie();
  const user = await getCurrentUser();
  if (!session || !user?.person) return;

  const progress = await apiGetTourProgress(session.accessToken, user.person.id, tourKey);
  if (!progress) return;

  await apiDeleteTourProgress(session.accessToken, progress.id);
}
