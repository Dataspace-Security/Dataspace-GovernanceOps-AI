import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "crypto";

/**
 * Secret-at-rest encryption (Sprint hardening). AES-256-GCM with a key derived
 * from APP_ENCRYPTION_KEY. Connector OAuth tokens (and any other secret column)
 * must round-trip through these helpers before persistence.
 *
 * Null-safe: with no APP_ENCRYPTION_KEY (e.g. local dev), values pass through
 * unencrypted so the app still works — `decryptSecret` also returns any value
 * lacking the versioned prefix unchanged (back-compat with pre-encryption rows).
 */

const PREFIX = "enc:v1:";

function key(): Buffer | null {
  const raw = process.env.APP_ENCRYPTION_KEY;
  if (!raw) return null;
  // Derive a stable 32-byte key from whatever the operator provides.
  return createHash("sha256").update(raw).digest();
}

/** Encrypt a secret for storage. Returns plaintext if no key is configured. */
export function encryptSecret(plain: string): string {
  const k = key();
  if (!k) return plain;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`;
}

/** Decrypt a stored secret. Returns the value unchanged if it isn't encrypted. */
export function decryptSecret(stored: string): string {
  if (!stored.startsWith(PREFIX)) return stored;
  const k = key();
  if (!k) {
    throw new Error("APP_ENCRYPTION_KEY missing — cannot decrypt secret");
  }
  const [ivB64, tagB64, dataB64] = stored.slice(PREFIX.length).split(":");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    k,
    Buffer.from(ivB64, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

/** True when the value is in the versioned encrypted form. */
export function isEncrypted(value: string | null | undefined): boolean {
  return typeof value === "string" && value.startsWith(PREFIX);
}
