import { createHash, createHmac } from "node:crypto";

/**
 * Lightweight, zero-dependency S3-compatible client tailored for Contabo Object Storage
 * (and standard S3 providers). Uses Node.js crypto + fetch with AWS Signature Version 4.
 */

function sha256(data: string | Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmac(key: string | Buffer, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

function getSignatureKey(
  secretKey: string,
  dateStamp: string,
  regionName: string,
  serviceName: string,
): Buffer {
  const kDate = hmac("AWS4" + secretKey, dateStamp);
  const kRegion = hmac(kDate, regionName);
  const kService = hmac(kRegion, serviceName);
  return hmac(kService, "aws4_request");
}

export function isS3Configured(): boolean {
  return Boolean(
    process.env.S3_BUCKET &&
    process.env.S3_ENDPOINT &&
    process.env.S3_ACCESS_KEY_ID &&
    process.env.S3_SECRET_ACCESS_KEY,
  );
}

function getS3Config() {
  const bucket = process.env.S3_BUCKET ?? "";
  const endpoint = (process.env.S3_ENDPOINT ?? "").replace(/\/+$/, "");
  const region = process.env.S3_REGION ?? "eu2";
  const accessKey = process.env.S3_ACCESS_KEY_ID ?? "";
  const secretKey = process.env.S3_SECRET_ACCESS_KEY ?? "";
  const forcePathStyle = matchesBoolean(process.env.S3_FORCE_PATH_STYLE, true);
  return { bucket, endpoint, region, accessKey, secretKey, forcePathStyle };
}

function encodeS3Key(key: string): string {
  return key
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

async function s3Request(
  method: "PUT" | "GET" | "DELETE",
  key: string,
  body: Buffer | null = null,
  contentType?: string,
): Promise<Response> {
  const config = getS3Config();
  if (
    !config.bucket ||
    !config.endpoint ||
    !config.accessKey ||
    !config.secretKey
  ) {
    throw new Error("S3 object storage is not properly configured");
  }

  const urlObj = new URL(config.endpoint);
  const encodedKey = encodeS3Key(key);
  const host = config.forcePathStyle
    ? urlObj.host
    : `${config.bucket}.${urlObj.host}`;
  const canonicalUri = config.forcePathStyle
    ? `/${config.bucket}/${encodedKey}`
    : `/${encodedKey}`;
  const fullUrl = config.forcePathStyle
    ? `${config.endpoint}${canonicalUri}`
    : `${urlObj.protocol}//${config.bucket}.${urlObj.host}${canonicalUri}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]/g, "").split(".")[0] + "Z";
  const dateStamp = amzDate.substring(0, 8);

  const payloadHash = body ? sha256(body) : sha256("");

  // Build headers map
  const headersMap: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };

  if (contentType && method === "PUT") {
    headersMap["content-type"] = contentType;
  }

  const sortedHeaderKeys = Object.keys(headersMap).sort();
  const canonicalHeaders = sortedHeaderKeys
    .map((k) => `${k.toLowerCase()}:${headersMap[k].trim()}\n`)
    .join("");
  const signedHeaders = sortedHeaderKeys.map((k) => k.toLowerCase()).join(";");

  const canonicalRequest = [
    method,
    canonicalUri,
    "", // Canonical Query String
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${config.region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256(canonicalRequest),
  ].join("\n");

  const signingKey = getSignatureKey(
    config.secretKey,
    dateStamp,
    config.region,
    "s3",
  );
  const signature = createHmac("sha256", signingKey)
    .update(stringToSign, "utf8")
    .digest("hex");

  const authorizationHeader = `AWS4-HMAC-SHA256 Credential=${config.accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const fetchHeaders: Record<string, string> = {
    ...headersMap,
    Authorization: authorizationHeader,
  };

  const response = await fetch(fullUrl, {
    method,
    headers: fetchHeaders,
    body: method === "PUT" && body ? new Uint8Array(body) : undefined,
  });

  return response;
}

function matchesBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

export async function putS3Object(
  key: string,
  body: Buffer,
  contentType?: string,
): Promise<void> {
  const res = await s3Request("PUT", key, body, contentType);
  if (!res.ok) {
    const errorText = await res.text().catch(() => "");
    throw new Error(`S3 PutObject failed [HTTP ${res.status}]: ${errorText}`);
  }
}

export async function getS3Object(key: string): Promise<Buffer> {
  const res = await s3Request("GET", key);
  if (!res.ok) {
    const errorText = await res.text().catch(() => "");
    throw new Error(`S3 GetObject failed [HTTP ${res.status}]: ${errorText}`);
  }
  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function deleteS3Object(key: string): Promise<void> {
  try {
    const res = await s3Request("DELETE", key);
    if (!res.ok && res.status !== 404) {
      const errorText = await res.text().catch(() => "");
      console.warn(`[S3 DeleteObject] HTTP ${res.status}: ${errorText}`);
    }
  } catch (err) {
    console.warn("[S3 DeleteObject] Error:", err);
  }
}
