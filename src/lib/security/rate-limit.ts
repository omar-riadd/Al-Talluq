import crypto from "node:crypto";
import { isIP } from "node:net";
import { lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema/ops";

export const DEFAULT_INQUIRY_RATE_LIMIT_MAX = 5;
export const DEFAULT_INQUIRY_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Only Cloudflare's edge-overwritten client IP header (`cf-connecting-ip`) is trusted,
 * since public traffic arrives exclusively through Cloudflare Tunnel (`cloudflared`)
 * into Next.js bound to `127.0.0.1`.
 * Visitor-spoofable headers (`x-forwarded-for`, `x-real-ip`, `x-vercel-forwarded-for`,
 * `forwarded`, `client-ip`, `true-client-ip`) are strictly ignored/rejected.
 */
const ALLOWED_PLATFORM_IP_HEADERS = new Set<string>(["cf-connecting-ip"]);

const DEFAULT_PLATFORM_IP_HEADER = "cf-connecting-ip";
const DEV_FALLBACK_IP_SALT = "dev-only-ip-hash-salt-never-use-in-production";
const UNTRUSTED_CLIENT_SENTINEL = "no-trusted-platform-ip";

export class RateLimitConfigError extends Error {
  readonly status = 503 as const;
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
  return env.NODE_ENV === "production" && env.CI !== "true";
}

/**
 * Returns the single Cloudflare edge IP header trusted for client identification (`cf-connecting-ip`).
 * Rejects any other header (including `x-forwarded-for` and `x-vercel-forwarded-for`) even if misconfigured.
 */
export function resolveTrustedIpHeader(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env.TRUSTED_CLIENT_IP_HEADER?.trim().toLowerCase();
  if (!configured) {
    return DEFAULT_PLATFORM_IP_HEADER;
  }
  if (!ALLOWED_PLATFORM_IP_HEADERS.has(configured)) {
    throw new RateLimitConfigError(
      `Unsupported TRUSTED_CLIENT_IP_HEADER "${configured}". Only Cloudflare's edge-overwritten header (${Array.from(ALLOWED_PLATFORM_IP_HEADERS).join(", ")}) is allowed.`,
    );
  }
  return configured;
}

/**
 * Extracts the client IP exclusively from Cloudflare's `cf-connecting-ip` header.
 * Never reads visitor-spoofable or retired headers (`x-vercel-forwarded-for`, `x-forwarded-for`, `x-real-ip`, etc.).
 * Fails closed (`RateLimitConfigError`) in production if `cf-connecting-ip` is missing or not a valid single IP literal.
 * Returns `null` in dev/test/CI when absent.
 */
export function extractTrustedClientIp(
  headers: Headers,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const headerName = resolveTrustedIpHeader(env);
  const raw = headers.get(headerName)?.trim();

  if (!raw || raw.includes(",")) {
    if (isProductionRuntime(env)) {
      throw new RateLimitConfigError(
        `Missing or invalid ${headerName} header in production; refusing unproxied request.`,
      );
    }
    return null;
  }

  // Strip optional IPv6 brackets (e.g. "[::1]") before validating
  const normalized = raw.startsWith("[") && raw.endsWith("]") ? raw.slice(1, -1) : raw;
  if (isIP(normalized) === 0) {
    if (isProductionRuntime(env)) {
      throw new RateLimitConfigError(
        `Invalid ${headerName} IP literal in production; refusing request.`,
      );
    }
    return null;
  }

  return normalized.toLowerCase();
}

/**
 * Reduces an address to the unit one visitor controls. A single IPv6 customer owns a whole
 * /64 (2^64 addresses), so counting full IPv6 addresses would never limit anyone.
 */
export function toRateLimitSubject(ip: string): string {
  if (isIP(ip) !== 6) return ip;

  let canonical: string;
  try {
    canonical = new URL(`http://[${ip}]/`).hostname.slice(1, -1);
  } catch {
    return ip;
  }

  const [head = "", tail] = canonical.split("::");
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail ? tail.split(":") : [];
  const missing = tail === undefined ? 0 : 8 - headGroups.length - tailGroups.length;
  const groups = [...headGroups, ...Array<string>(missing).fill("0"), ...tailGroups];

  // IPv4-mapped (::ffff:a.b.c.d) is really one IPv4 client
  if (groups.slice(0, 5).every((g) => g === "0") && groups[5] === "ffff") {
    const value = (parseInt(groups[6]!, 16) << 16) | parseInt(groups[7]!, 16);
    return [24, 16, 8, 0].map((shift) => (value >>> shift) & 255).join(".");
  }

  return `${groups.slice(0, 4).join(":")}::/64`;
}

/**
 * Computes an HMAC-SHA-256 digest of the client IP (or fixed dev/CI sentinel when absent)
 * using the server-side `IP_HASH_SALT` secret key so raw IPs are never persisted to PostgreSQL.
 */
export function hashClientIp(ip: string | null, env: NodeJS.ProcessEnv = process.env): string {
  const configuredSalt = env.IP_HASH_SALT?.trim() ?? "";

  if (isProductionRuntime(env) && !configuredSalt) {
    throw new RateLimitConfigError("IP_HASH_SALT is required in production.");
  }

  const salt = configuredSalt || DEV_FALLBACK_IP_SALT;
  const subject = ip ? toRateLimitSubject(ip) : UNTRUSTED_CLIENT_SENTINEL;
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
 * using a single `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` statement.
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
