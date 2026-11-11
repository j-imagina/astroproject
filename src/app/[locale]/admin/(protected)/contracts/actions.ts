"use server";

import { isAdminSpace } from "@/lib/auth/access";
import { getActiveSpace, getOccupantsForContract, getPeopleDirectory } from "@/lib/auth/dal";
import { deleteFile, getFileUrl, listFiles, uploadFile } from "@/lib/auth/api";
import { getSessionCookie } from "@/lib/auth/session";
import { ApiClientError, type FileItem } from "@/lib/auth/types";

export type ContractOccupant = { name: string; isPrimary: boolean; isMinor: boolean };

/** Residents of a lease, with names. Only the condominium's administrator can read them. */
export async function getContractOccupantsAction(
  contractId: string
): Promise<{ error?: string; occupants?: ContractOccupant[] }> {
  const activeSpace = await getActiveSpace();
  if (!isAdminSpace(activeSpace)) return { error: "FORBIDDEN" };

  const [ occupants, directory ] = await Promise.all([
    getOccupantsForContract(contractId),
    getPeopleDirectory(activeSpace.condominiumId),
  ]);
  const names = new Map(directory.map((entry) => [ entry.personId, `${entry.firstName} ${entry.lastName}`.trim() ]));

  return {
    occupants: occupants.map((occupant) => ({
      name: names.get(occupant.personId) ?? "—",
      isPrimary: occupant.isPrimary,
      isMinor: occupant.isMinor,
    })),
  };
}

/** Records that accept private attachments. */
const FILE_TABLES = [ "owner_contracts", "resident_contracts", "payments", "maintenance_requests", "support_messages" ] as const;

async function adminAccess(): Promise<{ condominiumId: string; accessToken: string } | { error: string }> {
  const activeSpace = await getActiveSpace();
  if (!isAdminSpace(activeSpace)) return { error: "FORBIDDEN" };
  const session = await getSessionCookie();
  if (!session) return { error: "UNAUTHORIZED" };
  return { condominiumId: activeSpace.condominiumId, accessToken: session.accessToken };
}

/** Return normalized uppercase API codes so error handling stays consistent. */
function errorCode(err: unknown): string {
  return err instanceof ApiClientError ? err.code : "INTERNAL_ERROR";
}

export async function listContractFilesAction(
  entityTable: string,
  entityId: string
): Promise<{ error?: string; files?: FileItem[] }> {
  if (!FILE_TABLES.includes(entityTable as (typeof FILE_TABLES)[number])) return { error: "VALIDATION_ERROR" };
  const access = await adminAccess();
  if ("error" in access) return access;
  try {
    return { files: await listFiles(access.accessToken, access.condominiumId, entityTable, entityId) };
  } catch (err) {
    return { error: errorCode(err) };
  }
}

export async function uploadContractFileAction(
  entityTable: string,
  entityId: string,
  formData: FormData
): Promise<{ error?: string; file?: FileItem }> {
  const file = formData.get("file");
  const fileName = formData.get("fileName");
  if (!FILE_TABLES.includes(entityTable as (typeof FILE_TABLES)[number]) || !(file instanceof File)) {
    return { error: "VALIDATION_ERROR" };
  }
  const access = await adminAccess();
  if ("error" in access) return access;
  try {
    const saved = await uploadFile(access.accessToken, access.condominiumId, {
      entityTable,
      entityId,
      file,
      fileName: typeof fileName === "string" ? fileName : undefined,
    });
    return { file: saved };
  } catch (err) {
    return { error: errorCode(err) };
  }
}

/** A new link each time: the API's links expire after about five minutes. */
export async function getContractFileUrlAction(fileId: string): Promise<{ error?: string; url?: string }> {
  const access = await adminAccess();
  if ("error" in access) return access;
  try {
    const { url } = await getFileUrl(access.accessToken, access.condominiumId, fileId);
    return { url };
  } catch (err) {
    return { error: errorCode(err) };
  }
}

export async function deleteContractFileAction(fileId: string): Promise<{ error?: string }> {
  const access = await adminAccess();
  if ("error" in access) return access;
  try {
    await deleteFile(access.accessToken, access.condominiumId, fileId);
    return {};
  } catch (err) {
    return { error: errorCode(err) };
  }
}
