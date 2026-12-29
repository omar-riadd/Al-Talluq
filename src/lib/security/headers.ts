import { isSearchIndexingAllowed } from "../seo/site-url";

export interface HttpHeaderEntry {
  key: string;
  value: string;
}

function parseSafeOrigin(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function resolveR2PresignOrigin(env: NodeJS.ProcessEnv): string | null {
  const accountId = env.R2_ACCOUNT_ID?.trim();
  if (!accountId || !/^[a-zA-Z0-9_-]+$/.test(accountId)) {
    return null;
  }
  return `https://${accountId}.eu.r2.cloudflarestorage.com`;
}

function shouldUpgradeInsecureRequests(env: NodeJS.ProcessEnv): boolean {
  if (env.VERCEL_ENV === "production" || env.VERCEL_ENV === "preview") {
    return true;
  }
  if (env.NODE_ENV !== "production" || env.CI === "true") {
    return false;
  }
  const siteUrl = env.SITE_URL?.trim() || env.BETTER_AUTH_URL?.trim() || "";
  return siteUrl.startsWith("https://");
}

/**
 * Builds the strict Content-Security-Policy header covering:
 * - Self-hosted Next.js scripts/styles/fonts (`next/font/google` serves from `'self'`)
 * - Cloudflare Turnstile widget (`https://challenges.cloudflare.com`)
 * - Admin 2FA QR codes (`data:` in `img-src`) and local/R2 media previews (`blob:` + optional R2 public origin)
 * - Optional EU R2 presigned PUT endpoint in `connect-src`
 * - Zero `unsafe-eval` in production
 */
export function buildContentSecurityPolicy(env: NodeJS.ProcessEnv = process.env): string {
  const isDev = env.NODE_ENV === "development";
  const r2PublicOrigin = parseSafeOrigin(env.R2_PUBLIC_BASE_URL);
  const r2PresignOrigin = resolveR2PresignOrigin(env);

  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    "https://challenges.cloudflare.com",
    ...(isDev ? ["'unsafe-eval'"] : []),
  ].join(" ");

  const imgSrc = ["'self'", "data:", "blob:", ...(r2PublicOrigin ? [r2PublicOrigin] : [])].join(
    " ",
  );

  const connectSrc = [
    "'self'",
    "https://challenges.cloudflare.com",
    ...(r2PresignOrigin ? [r2PresignOrigin] : []),
  ].join(" ");

  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSrc}`,
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    "frame-src https://challenges.cloudflare.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(shouldUpgradeInsecureRequests(env) ? ["upgrade-insecure-requests"] : []),
  ];

  return directives.join("; ");
}

/**
 * Builds global HTTP security headers.
 * HSTS intentionally omits `includeSubDomains` and `preload` because other client
 * subdomains are not yet controlled by this application.
 */
export function buildSecurityHeaders(env: NodeJS.ProcessEnv = process.env): HttpHeaderEntry[] {
  const headers: HttpHeaderEntry[] = [
    {
      key: "Content-Security-Policy",
      value: buildContentSecurityPolicy(env),
    },
    {
      key: "Strict-Transport-Security",
      value: "max-age=63072000",
    },
    {
      key: "X-Frame-Options",
      value: "DENY",
    },
    {
      key: "X-Content-Type-Options",
      value: "nosniff",
    },
    {
      key: "Referrer-Policy",
      value: "strict-origin-when-cross-origin",
    },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
    },
  ];

  if (!isSearchIndexingAllowed(env)) {
    headers.push({
      key: "X-Robots-Tag",
      value: "noindex, nofollow",
    });
  }

  return headers;
}
