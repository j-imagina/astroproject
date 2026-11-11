"use server";

import { approvePaymentReport, listFiles, rejectPaymentReport } from "@/lib/auth/api";
import { isAdminSpace } from "@/lib/auth/access";
import { getActiveSpace } from "@/lib/auth/dal";
import { getSessionCookie } from "@/lib/auth/session";
import { ApiClientError, type FileItem } from "@/lib/auth/types";
import { rejectReportSchema } from "./validation";

/** Only the condominium's administrator reviews reports. The API checks again. */
async function adminAccess(): Promise<{ condominiumId: string; accessToken: string } | { error: string }> {
  const activeSpace = await getActiveSpace();
  if (!isAdminSpace(activeSpace)) return { error: "FORBIDDEN" };
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };
  return { condominiumId: activeSpace.condominiumId, accessToken: session.accessToken };
}

/** The API's own code (receipt_required, ...), so the screen can explain what went wrong. */
function errorCode(err: unknown): string {
  return err instanceof ApiClientError ? (err.rawCode ?? err.code) : "INTERNAL_ERROR";
}

export async function approveReportAction(reportId: string): Promise<{ error?: string }> {
  const access = await adminAccess();
  if ("error" in access) return access;
  try {
    await approvePaymentReport(access.accessToken, access.condominiumId, reportId);
    return {};
  } catch (err) {
    return { error: errorCode(err) };
  }
}

export async function rejectReportAction(
  reportId: string,
  values: { reason: string; newDueDate: string }
): Promise<{ error?: string }> {
  const parsed = rejectReportSchema.safeParse(values);
  if (!parsed.success) return { error: "VALIDATION_ERROR" };
  const access = await adminAccess();
  if ("error" in access) return access;
  try {
    await rejectPaymentReport(access.accessToken, access.condominiumId, reportId, parsed.data);
    return {};
  } catch (err) {
    return { error: errorCode(err) };
  }
}

/** The receipts attached to a report, oldest first. */
export async function listReceiptsAction(reportId: string): Promise<{ error?: string; files?: FileItem[] }> {
  const access = await adminAccess();
  if ("error" in access) return access;
  try {
    return { files: await listFiles(access.accessToken, access.condominiumId, "payment_reports", reportId) };
  } catch (err) {
    return { error: errorCode(err) };
  }
}
