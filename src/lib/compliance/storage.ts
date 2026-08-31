import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import {
  isS3Configured,
  putS3Object,
  getS3Object,
  deleteS3Object,
} from "./s3-contabo";

/**
 * Evidence file storage. Pluggable backend behind a tiny interface so a cloud
 * object store (S3 / Cloudflare R2 / UploadThing) can drop in without touching
 * the routes. The default backend is the local filesystem (works out of the box,
 * no credentials); set `S3_BUCKET` etc. in `.env` to switch to S3/R2 later.
 *
 * Files are served through an authenticated, tenant-scoped streaming route
 * (`/api/compliance/evidence/[id]/file`) — never a public bucket URL — so DPDP
 * evidence isn't exposed by an unguessable link alone.
 */

export const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024; // 10 MB

// Allow-list of evidence document/image types (extension → mime).
export const ALLOWED_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  txt: "text/plain",
  csv: "text/csv",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  zip: "application/zip",
};

export function extOf(fileName: string): string {
  return (fileName.split(".").pop() ?? "").toLowerCase();
}

export function isAllowedType(fileName: string): boolean {
  return extOf(fileName) in ALLOWED_TYPES;
}

export function contentTypeFor(fileName: string): string {
  return ALLOWED_TYPES[extOf(fileName)] ?? "application/octet-stream";
}

const STORAGE_DIR =
  process.env.EVIDENCE_STORAGE_DIR ?? path.join(process.cwd(), ".uploads");

/** Sanitise a user-supplied filename to a safe basename. */
function safeName(fileName: string): string {
  return (
    path
      .basename(fileName)
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(-120) || "file"
  );
}

/** Supported folder categories in Contabo Object Storage / local storage */
export type StorageFolder =
  "evidence" | "policies" | "vapt" | "reports" | "assets";

/** Build a structured, folder-prefixed storage key */
export function buildStorageKey(
  itemIdOrPath: string,
  fileName: string,
  defaultFolder: StorageFolder = "evidence",
): string {
  const safe = safeName(fileName);
  const uuid = randomUUID();

  // If itemIdOrPath already specifies a folder path (e.g. "vapt/123", "policy/org/key"), preserve it.
  if (itemIdOrPath.includes("/")) {
    return `${itemIdOrPath}/${uuid}-${safe}`;
  }

  // Otherwise route into the specified folder category.
  return `${defaultFolder}/${itemIdOrPath}/${uuid}-${safe}`;
}

/**
 * Persist evidence bytes and return an opaque storage `key`. The key is stored in
 * `Evidence.fileUrl`; the download route resolves it back to bytes.
 */
export async function putEvidenceFile(
  itemId: string,
  fileName: string,
  bytes: Buffer,
  folder: StorageFolder = "evidence",
): Promise<{ key: string }> {
  const key = buildStorageKey(itemId, fileName, folder);

  if (isS3Configured()) {
    const contentType = contentTypeFor(fileName);
    await putS3Object(key, bytes, contentType);
    return { key };
  }

  // Local filesystem fallback
  const dest = path.join(STORAGE_DIR, key);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, bytes);
  return { key };
}

/** Helper: Store a policy document in the `policies/` folder */
export async function putPolicyDocument(
  orgId: string,
  policyKey: string,
  fileName: string,
  bytes: Buffer,
): Promise<{ key: string }> {
  return putEvidenceFile(
    `policies/${orgId}/${policyKey}`,
    fileName,
    bytes,
    "policies",
  );
}

/** Helper: Store a VAPT report in the `vapt/` folder */
export async function putVaptReport(
  vaptId: string,
  fileName: string,
  bytes: Buffer,
): Promise<{ key: string }> {
  return putEvidenceFile(`vapt/${vaptId}`, fileName, bytes, "vapt");
}

/** Helper: Store an audit report PDF/Excel in the `reports/` folder */
export async function putAuditReport(
  assessmentId: string,
  fileName: string,
  bytes: Buffer,
): Promise<{ key: string }> {
  return putEvidenceFile(`reports/${assessmentId}`, fileName, bytes, "reports");
}

/** Helper: Store general assets/logos in the `assets/` folder */
export async function putAssetFile(
  category: string,
  fileName: string,
  bytes: Buffer,
): Promise<{ key: string }> {
  return putEvidenceFile(`assets/${category}`, fileName, bytes, "assets");
}

/** Read evidence bytes back by key. */
export async function readEvidenceFile(key: string): Promise<Buffer> {
  if (isS3Configured()) {
    return getS3Object(key);
  }

  // Local filesystem fallback
  const resolved = path.resolve(STORAGE_DIR, key);
  // Guard against path traversal: the resolved path must stay under STORAGE_DIR.
  if (!resolved.startsWith(path.resolve(STORAGE_DIR) + path.sep)) {
    throw new Error("invalid-key");
  }
  return readFile(resolved);
}

/** Best-effort delete (never throws). */
export async function deleteEvidenceFile(key: string): Promise<void> {
  try {
    if (isS3Configured()) {
      await deleteS3Object(key);
      return;
    }

    // Local filesystem fallback
    const resolved = path.resolve(STORAGE_DIR, key);
    if (resolved.startsWith(path.resolve(STORAGE_DIR) + path.sep)) {
      await unlink(resolved);
    }
  } catch {
    // ignore — the DB row is the source of truth
  }
}
