"use server";

import {
  createBatchInvoices as apiCreateBatchInvoices,
  previewBatchInvoices as apiPreviewBatchInvoices,
  createInvoice as apiCreateInvoice,
  createPayment as apiCreatePayment,
  getFileUrl,
  listFiles,
  uploadFile,
  getOwner as apiGetOwner,
  listOwnerUnitsForUnit as apiListOwnerUnitsForUnit,
  listPaymentsForInvoice as apiListPaymentsForInvoice,
  updateInvoice as apiUpdateInvoice,
} from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import { getActiveSpace } from "@/lib/auth/dal";
import { isAdminSpace } from "@/lib/auth/access";
import {
  ApiClientError,
  type ApiErrorCode,
  type BatchInvoiceBody,
  type BatchInvoiceSummary,
  type BatchInvoiceTarget,
  type Invoice,
  type Payment,
  type PaymentMethod,
  type FileItem,
  type ValidationErrorDetails,
} from "@/lib/auth/types";
import type { ZodError } from "zod";
import { batchInvoiceSchema, invoiceSchema, paymentSchema } from "./validation";

/** Codes the UI translates. NO_OWNER is raised here, when a unit has no current owner to bill. */
export type BillingErrorCode = ApiErrorCode | "NO_OWNER";

type Failure = { error?: BillingErrorCode; fields?: string[] };

function validationFailure(zodError: ZodError): Failure {
  return { error: "VALIDATION_ERROR", fields: Object.keys(zodError.flatten().fieldErrors) };
}

function apiFailure(err: unknown): Failure {
  if (!(err instanceof ApiClientError)) return { error: "INTERNAL_ERROR" };

  const fields =
    err.code === "VALIDATION_ERROR"
      ? Object.keys((err.details as ValidationErrorDetails | undefined)?.fieldErrors ?? {})
      : undefined;
  return { error: err.code, fields };
}

/** First day of the month for a "YYYY-MM-DD" value. Billing periods are always whole months. */
function firstOfMonth(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

export type InvoiceResult = Failure & { invoice?: Invoice };

export async function createInvoiceAction(formData: FormData): Promise<InvoiceResult> {
  const parsed = invoiceSchema.safeParse({
    unitId: formData.get("unitId"),
    invoiceTypeId: formData.get("invoiceTypeId"),
    description: formData.get("description"),
    billingPeriod: formData.get("billingPeriod"),
    amount: formData.get("amount"),
    dueOn: formData.get("dueOn"),
  });
  if (!parsed.success) return validationFailure(parsed.error);

  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    // An invoice is billed to whoever currently owns the unit: the owner link with no sale date.
    const ownerLinks = await apiListOwnerUnitsForUnit(session.accessToken, parsed.data.unitId);
    const currentOwner = ownerLinks.find((link) => !link.soldOn);
    if (!currentOwner) return { error: "NO_OWNER" };

    // Units not yet sold sit under the condominium's placeholder owner, which must never be billed.
    const owner = await apiGetOwner(session.accessToken, currentOwner.ownerId);
    if (owner.isPlaceholder) return { error: "NO_OWNER" };

    const invoice = await apiCreateInvoice(session.accessToken, {
      unitId: parsed.data.unitId,
      ownerId: owner.id,
      invoiceTypeId: parsed.data.invoiceTypeId,
      description: parsed.data.description,
      billingPeriod: firstOfMonth(parsed.data.billingPeriod),
      amount: Number(parsed.data.amount),
      dueOn: parsed.data.dueOn,
    });
    return { invoice };
  } catch (err) {
    return apiFailure(err);
  }
}

export type BatchInvoiceResult = Failure & { summary?: BatchInvoiceSummary };

/** "all", or "<kind>:<id>". Anything else is rejected. */
function parseTarget(value: string): BatchInvoiceTarget | null {
  if (value === "all") return { type: "all" };
  const [ kind, id ] = value.split(":");
  if (!id) return null;
  if (kind === "tower") return { type: "tower", towerIds: [ id ] };
  if (kind === "unitType") return { type: "unitType", unitTypeIds: [ id ] };
  if (kind === "label") return { type: "label", labelIds: [ id ] };
  return null;
}

/**
 * Previews (mode "preview") or creates the same batch invoice for every unit the target selects.
 * Only the condominium's administrator can run it; the API checks again.
 */
export async function batchInvoiceAction(formData: FormData, mode: "preview" | "create"): Promise<BatchInvoiceResult> {
  const parsed = batchInvoiceSchema.safeParse({
    target: formData.get("target"),
    invoiceTypeId: formData.get("invoiceTypeId"),
    description: formData.get("description"),
    billingPeriod: formData.get("billingPeriod"),
    amount: formData.get("amount"),
    dueOn: formData.get("dueOn"),
  });
  if (!parsed.success) return validationFailure(parsed.error);

  const target = parseTarget(parsed.data.target);
  if (!target) return { error: "VALIDATION_ERROR" };

  const activeSpace = await getActiveSpace();
  if (!isAdminSpace(activeSpace)) return { error: "FORBIDDEN" };

  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  // The API takes a month (YYYY-MM); the form's date field gives a full date.
  const body: BatchInvoiceBody = {
    invoiceTypeId: parsed.data.invoiceTypeId,
    description: parsed.data.description,
    billingPeriod: parsed.data.billingPeriod.slice(0, 7),
    amount: Number(parsed.data.amount),
    dueOn: parsed.data.dueOn,
    target,
  };

  try {
    const call = mode === "preview" ? apiPreviewBatchInvoices : apiCreateBatchInvoices;
    const summary = await call(session.accessToken, activeSpace.condominiumId, body);
    return { summary };
  } catch (err) {
    return apiFailure(err);
  }
}

export type PaymentResult = Failure & { payment?: Payment };

async function billingFileAccess(): Promise<{ condominiumId: string; accessToken: string } | { error: BillingErrorCode }> {
  const activeSpace = await getActiveSpace();
  if (!isAdminSpace(activeSpace)) return { error: "FORBIDDEN" };
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };
  return { condominiumId: activeSpace.condominiumId, accessToken: session.accessToken };
}

export async function listPaymentFilesAction(paymentId: string): Promise<{ error?: BillingErrorCode; files?: FileItem[] }> {
  const access = await billingFileAccess();
  if ("error" in access) return access;
  try {
    return { files: await listFiles(access.accessToken, access.condominiumId, "payments", paymentId) };
  } catch (err) {
    return { error: err instanceof ApiClientError ? err.code : "INTERNAL_ERROR" };
  }
}

export async function uploadPaymentFileAction(paymentId: string, formData: FormData): Promise<{ error?: BillingErrorCode; file?: FileItem }> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "VALIDATION_ERROR" };
  const access = await billingFileAccess();
  if ("error" in access) return access;
  try {
    const saved = await uploadFile(access.accessToken, access.condominiumId, {
      entityTable: "payments", entityId: paymentId, file,
      fileName: formData.get("fileName")?.toString(),
    });
    return { file: saved };
  } catch (err) {
    return { error: err instanceof ApiClientError ? err.code : "INTERNAL_ERROR" };
  }
}

export async function getBillingFileUrlAction(fileId: string): Promise<{ error?: BillingErrorCode; url?: string }> {
  const access = await billingFileAccess();
  if ("error" in access) return access;
  try {
    const { url } = await getFileUrl(access.accessToken, access.condominiumId, fileId);
    return { url };
  } catch (err) {
    return { error: apiFailure(err).error ?? "INTERNAL_ERROR" };
  }
}

export async function registerPaymentAction(invoiceId: string, formData: FormData): Promise<PaymentResult> {
  const parsed = paymentSchema.safeParse({
    amount: formData.get("amount"),
    paidAt: formData.get("paidAt"),
    paymentMethod: formData.get("paymentMethod"),
    reference: formData.get("reference") || undefined,
  });
  if (!parsed.success) return validationFailure(parsed.error);

  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    const payment = await apiCreatePayment(session.accessToken, {
      invoiceId,
      amount: Number(parsed.data.amount),
      paidAt: parsed.data.paidAt,
      paymentMethod: parsed.data.paymentMethod as PaymentMethod,
      reference: parsed.data.reference || undefined,
    });
    return { payment };
  } catch (err) {
    return apiFailure(err);
  }
}

/** Voiding keeps the invoice on record, so it's a status change rather than a delete. */
export async function voidInvoiceAction(invoiceId: string): Promise<InvoiceResult> {
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    const invoice = await apiUpdateInvoice(session.accessToken, invoiceId, { status: "voided" });
    return { invoice };
  } catch (err) {
    return apiFailure(err);
  }
}

export type PaymentListResult = Failure & { payments?: Payment[] };

export async function listPaymentsAction(invoiceId: string): Promise<PaymentListResult> {
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };

  try {
    return { payments: await apiListPaymentsForInvoice(session.accessToken, invoiceId) };
  } catch (err) {
    return apiFailure(err);
  }
}
