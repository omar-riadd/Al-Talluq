import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type BucketVisibility = "public" | "private";

export class StorageConfigError extends Error {
  readonly status = 500 as const;
  readonly code = "STORAGE_CONFIG_ERROR" as const;

  constructor(message: string) {
    super(message);
    this.name = "StorageConfigError";
  }
}

export class StorageNotFoundError extends Error {
  readonly status = 404 as const;
  readonly code = "STORAGE_NOT_FOUND" as const;

  constructor(message = "Stored object not found.") {
    super(message);
    this.name = "StorageNotFoundError";
  }
}

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBucket: string;
  publicBaseUrl: string;
  privateBucket: string;
}

const REQUIRED_R2_VARS = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_PUBLIC_BUCKET",
  "R2_PUBLIC_BASE_URL",
  "R2_PRIVATE_BUCKET",
] as const;

function isProductionStorageRuntime(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === "production" && env.CI !== "true";
}

export function resolveR2Config(
  env: NodeJS.ProcessEnv = process.env,
): { mode: "r2"; config: R2Config } | { mode: "local"; rootDir: string } {
  const missing = REQUIRED_R2_VARS.filter((name) => !env[name]?.trim());

  if (missing.length === 0) {
    return {
      mode: "r2",
      config: {
        accountId: env.R2_ACCOUNT_ID!.trim(),
        accessKeyId: env.R2_ACCESS_KEY_ID!.trim(),
        secretAccessKey: env.R2_SECRET_ACCESS_KEY!.trim(),
        publicBucket: env.R2_PUBLIC_BUCKET!.trim(),
        publicBaseUrl: env.R2_PUBLIC_BASE_URL!.trim().replace(/\/+$/, ""),
        privateBucket: env.R2_PRIVATE_BUCKET!.trim(),
      },
    };
  }

  if (isProductionStorageRuntime(env)) {
    throw new StorageConfigError(
      `Missing required Cloudflare R2 environment variables in production: ${missing.join(", ")}`,
    );
  }

  return {
    mode: "local",
    rootDir: path.join(process.cwd(), ".local-storage"),
  };
}

let cachedS3: { accountId: string; client: S3Client } | null = null;

function getS3Client(config: R2Config): S3Client {
  if (cachedS3 && cachedS3.accountId === config.accountId) {
    return cachedS3.client;
  }
  const client = new S3Client({
    region: "auto",
    // The SDK default signs the checksum of an EMPTY body into presigned PUT URLs, so the
    // storage server would refuse every real file uploaded with them.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    endpoint: `https://${config.accountId}.eu.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  cachedS3 = { accountId: config.accountId, client };
  return client;
}

function assertSafeStorageKey(storageKey: string): void {
  if (
    !storageKey ||
    storageKey.includes("..") ||
    storageKey.startsWith("/") ||
    storageKey.includes("\\") ||
    !/^(public|private)\/[a-zA-Z0-9._-]+$/.test(storageKey)
  ) {
    throw new Error("Invalid storage key format.");
  }
}

function getLocalFilePath(
  rootDir: string,
  visibility: BucketVisibility,
  storageKey: string,
): string {
  assertSafeStorageKey(storageKey);
  const resolved = path.resolve(rootDir, visibility, storageKey);
  const base = path.resolve(rootDir, visibility);
  if (!resolved.startsWith(`${base}${path.sep}`)) {
    throw new Error("Resolved storage path escapes local storage root.");
  }
  return resolved;
}

export function buildStorageKey(visibility: BucketVisibility, extension: string): string {
  const cleanExt = extension.replace(/[^a-z0-9]/gi, "").toLowerCase();
  return `${visibility}/${crypto.randomUUID()}.${cleanExt}`;
}

export function buildPublicUrl(storageKey: string, env: NodeJS.ProcessEnv = process.env): string {
  assertSafeStorageKey(storageKey);
  const resolved = resolveR2Config(env);
  if (resolved.mode === "r2") {
    return `${resolved.config.publicBaseUrl}/${storageKey}`;
  }
  return `/api/media/local/${storageKey}`;
}

export async function putStorageObject(params: {
  visibility: BucketVisibility;
  storageKey: string;
  body: Buffer;
  contentType: string;
}): Promise<{ publicUrl: string | null }> {
  assertSafeStorageKey(params.storageKey);
  const resolved = resolveR2Config();

  if (resolved.mode === "r2") {
    const client = getS3Client(resolved.config);
    const bucket =
      params.visibility === "public" ? resolved.config.publicBucket : resolved.config.privateBucket;

    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: params.storageKey,
        Body: params.body,
        ContentType: params.contentType,
        ContentLength: params.body.byteLength,
      }),
    );

    return {
      publicUrl:
        params.visibility === "public"
          ? `${resolved.config.publicBaseUrl}/${params.storageKey}`
          : null,
    };
  }

  const filePath = getLocalFilePath(resolved.rootDir, params.visibility, params.storageKey);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, params.body);

  return {
    publicUrl: params.visibility === "public" ? buildPublicUrl(params.storageKey) : null,
  };
}

export async function getStorageObjectBuffer(params: {
  visibility: BucketVisibility;
  storageKey: string;
}): Promise<Buffer> {
  assertSafeStorageKey(params.storageKey);
  const resolved = resolveR2Config();

  if (resolved.mode === "r2") {
    const client = getS3Client(resolved.config);
    const bucket =
      params.visibility === "public" ? resolved.config.publicBucket : resolved.config.privateBucket;

    try {
      const response = await client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: params.storageKey,
        }),
      );
      if (!response.Body) {
        throw new StorageNotFoundError();
      }
      const bytes = await response.Body.transformToByteArray();
      return Buffer.from(bytes);
    } catch (err) {
      if (err instanceof StorageNotFoundError) throw err;
      const errName = err instanceof Error ? err.name : "";
      if (errName === "NoSuchKey" || errName === "NotFound") {
        throw new StorageNotFoundError();
      }
      throw err;
    }
  }

  const filePath = getLocalFilePath(resolved.rootDir, params.visibility, params.storageKey);
  try {
    return await fs.readFile(/*turbopackIgnore: true*/ filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
      throw new StorageNotFoundError();
    }
    throw err;
  }
}

export async function deleteStorageObject(params: {
  visibility: BucketVisibility;
  storageKey: string;
}): Promise<void> {
  assertSafeStorageKey(params.storageKey);
  const resolved = resolveR2Config();

  if (resolved.mode === "r2") {
    const client = getS3Client(resolved.config);
    const bucket =
      params.visibility === "public" ? resolved.config.publicBucket : resolved.config.privateBucket;

    await client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: params.storageKey,
      }),
    );
    return;
  }

  const filePath = getLocalFilePath(resolved.rootDir, params.visibility, params.storageKey);
  try {
    await fs.unlink(filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
      throw err;
    }
  }
}

// =====================================================================
// Off-PC Oman PDPL Erasure Ledger Tombstones (pdpl-erasures/*.json)
// =====================================================================

export type PdplErasureTombstoneKind = "inquiry_erasure" | "cv_purge";

export interface PdplErasureTombstone {
  kind: PdplErasureTombstoneKind;
  inquiryId: string;
  attachmentMediaId: string | null;
  erasedAt: string;
}

const TOMBSTONE_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function buildErasureTombstoneKey(tombstone: PdplErasureTombstone): string {
  if (!TOMBSTONE_UUID_REGEX.test(tombstone.inquiryId)) {
    throw new Error("Invalid inquiryId UUID for PDPL erasure tombstone.");
  }
  if (
    tombstone.attachmentMediaId !== null &&
    !TOMBSTONE_UUID_REGEX.test(tombstone.attachmentMediaId)
  ) {
    throw new Error("Invalid attachmentMediaId UUID for PDPL erasure tombstone.");
  }

  if (tombstone.kind === "cv_purge") {
    if (!tombstone.attachmentMediaId) {
      throw new Error("cv_purge erasure tombstone requires attachmentMediaId.");
    }
    return `pdpl-erasures/cv-${tombstone.attachmentMediaId.toLowerCase()}.json`;
  }

  if (tombstone.kind === "inquiry_erasure") {
    return `pdpl-erasures/inquiry-${tombstone.inquiryId.toLowerCase()}.json`;
  }

  throw new Error("Unsupported PDPL erasure tombstone kind.");
}

/**
 * Writes a strictly PII-free JSON tombstone to the off-PC R2 private bucket
 * under `pdpl-erasures/` so post-restore recovery can deterministically re-apply
 * PDPL erasures and CV purges before the site returns online.
 */
export async function putErasureTombstone(
  tombstone: PdplErasureTombstone,
): Promise<{ storageKey: string }> {
  const storageKey = buildErasureTombstoneKey(tombstone);
  const erasedAt = tombstone.erasedAt.trim();
  if (!erasedAt || Number.isNaN(Date.parse(erasedAt))) {
    throw new Error("Invalid erasedAt timestamp for PDPL erasure tombstone.");
  }

  // Explicitly serialize ONLY the 4 PII-free schema fields
  const sanitizedPayload: PdplErasureTombstone = {
    kind: tombstone.kind,
    inquiryId: tombstone.inquiryId.toLowerCase(),
    attachmentMediaId: tombstone.attachmentMediaId
      ? tombstone.attachmentMediaId.toLowerCase()
      : null,
    erasedAt,
  };
  const body = Buffer.from(`${JSON.stringify(sanitizedPayload)}\n`, "utf8");
  const resolved = resolveR2Config();

  if (resolved.mode === "r2") {
    const client = getS3Client(resolved.config);
    await client.send(
      new PutObjectCommand({
        Bucket: resolved.config.privateBucket,
        Key: storageKey,
        Body: body,
        ContentType: "application/json",
        ContentLength: body.byteLength,
      }),
    );
    return { storageKey };
  }

  const base = path.resolve(resolved.rootDir, "private", "pdpl-erasures");
  const filePath = path.resolve(resolved.rootDir, "private", storageKey);
  if (!filePath.startsWith(`${base}${path.sep}`)) {
    throw new Error("Resolved tombstone path escapes local storage root.");
  }
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, body);
  return { storageKey };
}

export async function createPresignedPdfPutUrl(params: {
  storageKey: string;
  contentLength: number;
  expiresInSeconds?: number;
}): Promise<{ uploadUrl: string; mode: "r2" | "local" }> {
  assertSafeStorageKey(params.storageKey);
  const resolved = resolveR2Config();

  if (resolved.mode === "r2") {
    const client = getS3Client(resolved.config);
    const command = new PutObjectCommand({
      Bucket: resolved.config.privateBucket,
      Key: params.storageKey,
      ContentType: "application/pdf",
      ContentLength: params.contentLength,
    });
    const uploadUrl = await getSignedUrl(client, command, {
      expiresIn: params.expiresInSeconds ?? 600,
    });
    return { uploadUrl, mode: "r2" };
  }

  // In local dev/test mode, the client uploads to our local dev PUT endpoint or test writes directly
  return {
    uploadUrl: `local://${params.storageKey}`,
    mode: "local",
  };
}

// =====================================================================
// Signed Presign Upload Ticket (prevents confirming arbitrary keys)
// =====================================================================

export interface PresignTicketPayload {
  storageKey: string;
  bucketVisibility: "private";
  maxSizeBytes: number;
  issuedBy: string;
  expiresAt: number;
}

function getTicketSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new StorageConfigError("BETTER_AUTH_SECRET is required to sign upload tickets.");
  }
  return "dev-only-presign-ticket-secret-do-not-use-in-prod";
}

export function signPresignTicket(payload: PresignTicketPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getTicketSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyPresignTicket(token: string, expectedUserId: string): PresignTicketPayload {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error("Invalid upload token format.");
  }
  const [body, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getTicketSecret())
    .update(body)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    throw new Error("Invalid upload token signature.");
  }

  const parsed = JSON.parse(
    Buffer.from(body, "base64url").toString("utf8"),
  ) as PresignTicketPayload;

  if (parsed.bucketVisibility !== "private") {
    throw new Error("Upload token bucket visibility mismatch.");
  }
  assertSafeStorageKey(parsed.storageKey);
  if (!parsed.storageKey.startsWith("private/")) {
    throw new Error("Upload token storage key must target private bucket.");
  }
  if (parsed.issuedBy !== expectedUserId) {
    throw new Error("Upload token does not belong to current user.");
  }
  if (typeof parsed.expiresAt !== "number" || Date.now() > parsed.expiresAt) {
    throw new Error("Upload token has expired.");
  }
  if (typeof parsed.maxSizeBytes !== "number" || parsed.maxSizeBytes <= 0) {
    throw new Error("Upload token size bound is invalid.");
  }

  return parsed;
}
