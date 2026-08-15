"use server";

import { redirect } from "@/i18n/navigation";
import { login as apiLogin } from "./api";
import { createSessionCookie, deleteSessionCookie } from "./session";
import { loginSchema } from "./validation";
import { ApiClientError, type ApiErrorCode } from "./types";
import type { Locale } from "@/i18n/routing";

export type LoginFormState = { error?: ApiErrorCode } | undefined;

export async function loginAction(
  locale: Locale,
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
  redirect({ href: "/admin", locale });
}

export async function logoutAction(locale: Locale) {
  await deleteSessionCookie();
  redirect({ href: "/admin/login", locale });
}
