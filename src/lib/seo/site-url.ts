export class SiteUrlConfigError extends Error {
  readonly status = 500 as const;
  readonly code = "SITE_URL_MISCONFIGURED" as const;

  constructor(message: string) {
    super(message);
    this.name = "SiteUrlConfigError";
  }
}

const DEFAULT_DEV_SITE_URL = "http://127.0.0.1:3000";

const NON_INDEXABLE_APP_ENVS = new Set(["staging", "preview", "development"]);

/**
 * True for real production deployments (Vercel production or non-CI NODE_ENV=production).
 */
export function isProductionSiteRuntime(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV !== "production") {
    return false;
  }
  if (env.VERCEL_ENV === "production") {
    return true;
  }
  return env.CI !== "true";
}

/**
 * Returns whether search engine indexing is permitted for this deployment.
 * Staging, preview, and development deployments (or ALLOW_INDEXING=false) are
 * strictly marked `noindex` across metadata, `robots.txt`, and `X-Robots-Tag`.
 */
export function isSearchIndexingAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.ALLOW_INDEXING?.trim().toLowerCase() === "false") {
    return false;
  }

  const vercelEnv = env.VERCEL_ENV?.trim().toLowerCase();
  if (vercelEnv === "preview" || vercelEnv === "development") {
    return false;
  }

  const appEnv = (env.APP_ENV ?? env.NEXT_PUBLIC_APP_ENV ?? "").trim().toLowerCase();
  if (appEnv && NON_INDEXABLE_APP_ENVS.has(appEnv)) {
    return false;
  }

  return true;
}

/**
 * Resolves the canonical public site origin strictly from server environment variables
 * (`SITE_URL`, falling back to `BETTER_AUTH_URL`) — NEVER from the HTTP `Host` header.
 *
 * Fails clearly with `SiteUrlConfigError` in production if missing or invalid
 * (and requires `https:` when `VERCEL_ENV === "production"`).
 */
export function getSiteBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.SITE_URL?.trim() || env.BETTER_AUTH_URL?.trim() || "";

  if (!raw) {
    if (isProductionSiteRuntime(env)) {
      throw new SiteUrlConfigError(
        "SITE_URL (or BETTER_AUTH_URL) environment variable is required in production.",
      );
    }
    return DEFAULT_DEV_SITE_URL;
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new SiteUrlConfigError(`Invalid SITE_URL / BETTER_AUTH_URL value: "${raw}".`);
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new SiteUrlConfigError(
      `SITE_URL / BETTER_AUTH_URL must use http:// or https:// (got "${parsed.protocol}").`,
    );
  }

  if (env.VERCEL_ENV === "production" && parsed.protocol !== "https:") {
    throw new SiteUrlConfigError("SITE_URL must use https:// in Vercel production deployments.");
  }

  return parsed.origin;
}

/**
 * Resolves a relative or absolute public URL against the configured site origin.
 */
export function toAbsoluteSiteUrl(urlOrPath: string, env: NodeJS.ProcessEnv = process.env): string {
  const trimmed = urlOrPath.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  const baseUrl = getSiteBaseUrl(env);
  const normalizedPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${baseUrl}${normalizedPath}`;
}
