"use server";

import { createCheckout, createPaymentReport, uploadFile } from "@/lib/auth/api";
import { isUnitScopedSpace } from "@/lib/auth/access";
import { getActiveSpace } from "@/lib/auth/dal";
import { getSessionCookie } from "@/lib/auth/session";
import { ApiClientError } from "@/lib/auth/types";
import { paymentReportSchema, type PaymentReportFormValues } from "./validation";

/** Residents and owners act on their own unit's invoices. The API checks again. */
async function residentAccess(): Promise<{ condominiumId: string; accessToken: string } | { error: string }> {
  const activeSpace = await getActiveSpace();
  if (!isUnitScopedSpace(activeSpace)) return { error: "FORBIDDEN" };
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };
  return { condominiumId: activeSpace.condominiumId, accessToken: session.accessToken };
}

/** The API's own code (report_amount_too_high, ...), so the screen can explain what went wrong. */
function errorCode(err: unknown): string {
  return err instanceof ApiClientError ? (err.rawCode ?? err.code) : "INTERNAL_ERROR";
}

export async function reportPaymentAction(
  invoiceId: string,
  values: PaymentReportFormValues
): Promise<{ error?: string; reportId?: string }> {
  const parsed = paymentReportSchema.safeParse(values);
  if (!parsed.success) return { error: "VALIDATION_ERROR" };
  const access = await residentAccess();
  if ("error" in access) return access;
  try {
    const report = await createPaymentReport(access.accessToken, access.condominiumId, invoiceId, {
      amount: Number(parsed.data.amount),
      reference: parsed.data.reference,
      paymentMethod: parsed.data.paymentMethod || undefined,
    });
    return { reportId: report.id };
  } catch (err) {
    return { error: errorCode(err) };
  }
}

/** The receipt that lets the report be approved automatically or reviewed by the administrator. */
export async function attachReceiptAction(reportId: string, formData: FormData): Promise<{ error?: string }> {
  const file = formData.get("file");
  if (!(file instanceof File)) return { error: "VALIDATION_ERROR" };
  const access = await residentAccess();
  if ("error" in access) return access;
  try {
    await uploadFile(access.accessToken, access.condominiumId, { entityTable: "payment_reports", entityId: reportId, file });
    return {};
  } catch (err) {
    return { error: errorCode(err) };
  }
}

/** Starts an online payment. The API sends back where to pay; the key keeps a repeated click to one checkout. */
export async function checkoutAction(
  invoiceId: string,
  provider: string,
  method: string,
  idempotencyKey: string
): Promise<{ error?: string; checkoutUrl?: string }> {
  const access = await residentAccess();
  if ("error" in access) return access;
  try {
    const { checkoutUrl } = await createCheckout(access.accessToken, access.condominiumId, { invoiceId, provider, method }, idempotencyKey);
    if (!checkoutUrl) return { error: "INTERNAL_ERROR" };
    return { checkoutUrl };
  } catch (err) {
    return { error: errorCode(err) };
  }
}
