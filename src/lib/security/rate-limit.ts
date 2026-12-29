import crypto from "node:crypto";
import { isIP } from "node:net";
import { lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema/ops";

export const DEFAULT_INQUIRY_RATE_LIMIT_MAX = 5;
export const DEFAULT_INQUIRY_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Only platform-managed headers overwritten at the hosting edge are permitted.
 * Visitor-spoofable headers (`x-forwarded-for`, `x-real-ip`, `forwarded`,
 * `client-ip`, `true-client-ip`) are intentionally excluded.
 */
const ALLOWED_PLATFORM_IP_HEADERS = new Set<string>(["x-vercel-forwarded-for", "cf-connecting-ip"]);

const DEFAULT_PLATFORM_IP_HEADER = "x-vercel-forwarded-for";
const DEV_FALLBACK_IP_SALT = "dev-only-ip-hash-salt-never-use-in-production";
const UNTRUSTED_CLIENT_SENTINEL = "no-trusted-platform-ip";

export class RateLimitConfigError extends Error {
  readonly status = 500 as const;
  readonly code = "RATE_LIMIT_CONFIG_ERROR" as const;

  constructor(message: string) {
    super(message);
    this.name = "RateLimitConfigError";
  }
}

export class RateLimitExceededError extends Error {
  readonly status = 429 as const;
  readonly code = "RATE_LIMITED" as const;
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number, message = "Too many requests. Please try again later.") {
    super(message);
    this.name = "RateLimitExceededError";
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterSeconds));
  }
}

function isProductionRuntime(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV !== "production") return false;
  if (env.VERCEL_ENV === "production") return true;
  return env.CI !== "true";
}

/**
 * Returns the single hosting-platform IP header trusted for client identification.
 * Defaults to `x-vercel-forwarded-for` (set and overwritten by Vercel Edge).
 * Rejects any spoofable header (such as `x-forwarded-for`) even if misconfigured.
 */
export function resolveTrustedIpHeader(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env.TRUSTED_CLIENT_IP_HEADER?.trim().toLowerCase();
  if (!configured) {
    return DEFAULT_PLATFORM_IP_HEADER;
  }
  if (!ALLOWED_PLATFORM_IP_HEADERS.has(configured)) {
    throw new RateLimitConfigError(
      `Unsupported TRUSTED_CLIENT_IP_HEADER "${configured}". Only platform-overwritten headers (${Array.from(ALLOWED_PLATFORM_IP_HEADERS).join(", ")}) are allowed.`,
    );
  }
  return configured;
}

/**
 * Extracts the client IP exclusively from the trusted hosting-platform header.
 * Never falls back to visitor-spoofable headers (`x-forwarded-for`, `x-real-ip`, etc.).
 * Returns null if the platform header is absent or not a valid single IPv4/IPv6 literal.
 */
export function extractTrustedClientIp(
  headers: Headers,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const headerName = resolveTrustedIpHeader(env);
  const raw = headers.get(headerName)?.trim();
  if (!raw || raw.includes(",")) {
    return null;
  }

  // Strip optional IPv6 brackets (e.g. "[::1]") before validating
  const normalized = raw.startsWith("[") && raw.endsWith("]") ? raw.slice(1, -1) : raw;
  if (isIP(normalized) === 0) {
    return null;
  }

  return normalized.toLowerCase();
}

/**
 * Hashes a client IP (or fixed sentinel when no trusted platform header is present)
 * with a server-side secret salt so raw IPs are never persisted to PostgreSQL.
 */
export function hashClientIp(ip: string | null, env: NodeJS.ProcessEnv = process.env): string {
  const configuredSalt = env.IP_HASH_SALT?.trim() ?? "";

  if (isProductionRuntime(env) && !configuredSalt) {
    throw new RateLimitConfigError("IP_HASH_SALT is required in production.");
  }

  const salt = configuredSalt || DEV_FALLBACK_IP_SALT;
  const subject = ip ?? UNTRUSTED_CLIENT_SENTINEL;
  return crypto.createHmac("sha256", salt).update(subject).digest("hex");
}

export interface RateLimitResult {
  allowed: boolean;
  requestCount: number;
  remaining: number;
  expiresAt: Date;
  retryAfterSeconds: number;
}

/**
 * Enforces an atomic PostgreSQL sliding/fixed-window rate limit in `rate_limits`
 * using a single `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` statement
 * (concurrency-safe on serverless Vercel Functions + Neon PostgreSQL).
 * Also performs opportunistic cleanup of expired rows.
 */
export async function enforceRateLimit(params: {
  key: string;
  maxRequests?: number;
  windowMs?: number;
  now?: Date;
}): Promise<RateLimitResult> {
  const maxRequests = params.maxRequests ?? DEFAULT_INQUIRY_RATE_LIMIT_MAX;
  const windowMs = params.windowMs ?? DEFAULT_INQUIRY_RATE_LIMIT_WINDOW_MS;
  const now = params.now ?? new Date();
  const nextExpiresAt = new Date(now.getTime() + windowMs);

  const [row] = await db
    .insert(rateLimits)
    .values({
      key: params.key,
      windowStart: now,
      requestCount: 1,
      expiresAt: nextExpiresAt,
    })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        windowStart: sql`CASE WHEN ${rateLimits.expiresAt} <= ${now} THEN ${now} ELSE ${rateLimits.windowStart} END`,
        requestCount: sql`CASE WHEN ${rateLimits.expiresAt} <= ${now} THEN 1 ELSE ${rateLimits.requestCount} + 1 END`,
        expiresAt: sql`CASE WHEN ${rateLimits.expiresAt} <= ${now} THEN ${nextExpiresAt} ELSE ${rateLimits.expiresAt} END`,
      },
    })
    .returning({
      requestCount: rateLimits.requestCount,
      expiresAt: rateLimits.expiresAt,
    });

  // Opportunistic expired-row cleanup (indexed via idx_rate_limits_expires)
  await db.delete(rateLimits).where(lte(rateLimits.expiresAt, now));

  const requestCount = row?.requestCount ?? 1;
  const expiresAt = row?.expiresAt ?? nextExpiresAt;
  const retryAfterSeconds = Math.max(1, Math.ceil((expiresAt.getTime() - now.getTime()) / 1000));

  if (requestCount > maxRequests) {
    throw new RateLimitExceededError(retryAfterSeconds);
  }

  return {
    allowed: true,
    requestCount,
    remaining: Math.max(0, maxRequests - requestCount),
    expiresAt,
    retryAfterSeconds,
  };
}
