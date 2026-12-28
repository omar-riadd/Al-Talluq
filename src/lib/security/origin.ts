export class CsrfOriginError extends Error {
  readonly status = 403 as const;
  readonly code = "CROSS_ORIGIN_FORBIDDEN" as const;

  constructor(message = "Cross-origin POST request rejected.") {
    super(message);
    this.name = "CsrfOriginError";
  }
}

function normalizeOrigin(raw: string): string | null {
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

/**
 * Rejects cross-origin state-changing requests (POST/PUT/PATCH/DELETE).
 * Checks `Sec-Fetch-Site`, `Origin`, and `Referer` against the request URL origin
 * and configured `BETTER_AUTH_URL` origin.
 */
export function assertSameOrigin(request: Request): void {
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    throw new CsrfOriginError("Cross-site request blocked by Sec-Fetch-Site.");
  }

  const allowedOrigins = new Set<string>();
  const reqOrigin = normalizeOrigin(request.url);
  if (reqOrigin) allowedOrigins.add(reqOrigin);

  const configuredOrigin = process.env.BETTER_AUTH_URL
    ? normalizeOrigin(process.env.BETTER_AUTH_URL)
    : null;
  if (configuredOrigin) allowedOrigins.add(configuredOrigin);

  const host = request.headers.get("host");
  const proto =
    request.headers.get("x-forwarded-proto") ??
    (reqOrigin?.startsWith("https:") ? "https" : "http");
  if (host) {
    const hostOrigin = normalizeOrigin(`${proto}://${host}`);
    if (hostOrigin) allowedOrigins.add(hostOrigin);
  }

  const originHeader = request.headers.get("origin");
  if (originHeader) {
    const normalized = normalizeOrigin(originHeader);
    if (!normalized || !allowedOrigins.has(normalized)) {
      throw new CsrfOriginError("Request Origin header does not match allowed origin.");
    }
    return;
  }

  const refererHeader = request.headers.get("referer");
  if (refererHeader) {
    const normalized = normalizeOrigin(refererHeader);
    if (!normalized || !allowedOrigins.has(normalized)) {
      throw new CsrfOriginError("Request Referer header does not match allowed origin.");
    }
  }
}
