"use server";

import { disconnectPaymentAccount, setPaymentAccountMethods } from "@/lib/auth/api";
import { isAdminSpace } from "@/lib/auth/access";
import { getActiveSpace } from "@/lib/auth/dal";
import { getSessionCookie } from "@/lib/auth/session";
import { ApiClientError, type PaymentAccount } from "@/lib/auth/types";

/** Only the condominium's administrator manages payment accounts. The API checks again. */
async function adminAccess(): Promise<{ condominiumId: string; accessToken: string } | { error: string }> {
  const activeSpace = await getActiveSpace();
  if (!isAdminSpace(activeSpace)) return { error: "FORBIDDEN" };
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };
  return { condominiumId: activeSpace.condominiumId, accessToken: session.accessToken };
}

/** The API's own code (method_not_offered, ...), so the screen can explain what went wrong. */
function errorCode(err: unknown): string {
  return err instanceof ApiClientError ? (err.rawCode ?? err.code) : "INTERNAL_ERROR";
}

export async function setPaymentMethodsAction(
  accountId: string,
  methods: Record<string, boolean>
): Promise<{ error?: string; account?: PaymentAccount }> {
  const access = await adminAccess();
  if ("error" in access) return access;
  try {
    return { account: await setPaymentAccountMethods(access.accessToken, access.condominiumId, accountId, methods) };
  } catch (err) {
    return { error: errorCode(err) };
  }
}

export async function disconnectPaymentAccountAction(accountId: string): Promise<{ error?: string; account?: PaymentAccount }> {
  const access = await adminAccess();
  if ("error" in access) return access;
  try {
    return { account: await disconnectPaymentAccount(access.accessToken, access.condominiumId, accountId) };
  } catch (err) {
    return { error: errorCode(err) };
  }
}
