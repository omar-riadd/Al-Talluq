import { INQUIRY_FIELD_LIMITS } from "@/lib/validation/inquiry";

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const DEFAULT_VERIFY_TIMEOUT_MS = 5_000;

/**
 * Official Cloudflare Turnstile dummy test keys for dev & CI ONLY.
 * See: https://developers.cloudflare.com/turnstile/troubleshooting/testing/
 */
export const CLOUDFLARE_TEST_SITE_KEY_ALWAYS_PASS = "1x00000000000000000000AA";
export const CLOUDFLARE_TEST_SECRET_KEY_ALWAYS_PASS = "1x0000000000000000000000000000000AA";

export const CLOUDFLARE_TEST_SITE_KEYS = new Set<string>([
  "1x00000000000000000000AA", // Always passes (visible)
  "2x00000000000000000000AB", // Always fails (visible)
  "1x00000000000000000000BB", // Always passes (invisible)
  "2x00000000000000000000BB", // Always fails (invisible)
  "3x00000000000000000000FF", // Forces interactive challenge
]);

export const CLOUDFLARE_TEST_SECRET_KEYS = new Set<string>([
  "1x0000000000000000000000000000000AA", // Always passes
  "2x0000000000000000000000000000000AA", // Always fails
  "3x0000000000000000000000000000000AA", // Token already spent
]);

export class TurnstileConfigError extends Error {
  readonly status = 503 as const;
  readonly code = "TURNSTILE_MISCONFIGURED" as const;

  constructor(message: string) {
    super(message);
    this.name = "TurnstileConfigError";
  }
}

export class TurnstileVerificationError extends Error {
  readonly status = 400 as const;
  readonly code = "TURNSTILE_FAILED" as const;
  readonly errorCodes: string[];

  constructor(message = "Turnstile security verification failed.", errorCodes: string[] = []) {
    super(message);
    this.name = "TurnstileVerificationError";
    this.errorCodes = errorCodes;
  }
}

/**
 * Returns true for real production runtimes (Vercel production or any non-CI
 * production Node server). Allows official Cloudflare test keys only in dev,
 * Vitest, or CI (`CI=true` without `VERCEL_ENV=production`).
 */
export function isProductionTurnstileRuntime(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV !== "production") {
    return false;
  }
  if (env.VERCEL_ENV === "production") {
    return true;
  }
  return env.CI !== "true";
}

export function isCloudflareTestSiteKey(key: string): boolean {
  return CLOUDFLARE_TEST_SITE_KEYS.has(key.trim());
}

export function isCloudflareTestSecretKey(key: string): boolean {
  return CLOUDFLARE_TEST_SECRET_KEYS.has(key.trim());
}

/**
 * Resolves the Cloudflare Turnstile site key for rendering the client widget.
 * Refuses to run in production if the key is missing or is a Cloudflare test key.
 */
export function resolveTurnstileSiteKey(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env.TURNSTILE_SITE_KEY?.trim() ?? "";

  if (isProductionTurnstileRuntime(env)) {
    if (!configured) {
      throw new TurnstileConfigError(
        "TURNSTILE_SITE_KEY is required in production and cannot be empty.",
      );
    }
    if (isCloudflareTestSiteKey(configured)) {
      throw new TurnstileConfigError(
        "Refusing to run production with a Cloudflare Turnstile test site key.",
      );
    }
    return configured;
  }

  return configured || CLOUDFLARE_TEST_SITE_KEY_ALWAYS_PASS;
}

/**
 * Resolves the Cloudflare Turnstile secret key for server-side siteverify calls.
 * Refuses to run in production if the key is missing or is a Cloudflare test key.
 */
export function resolveTurnstileSecretKey(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env.TURNSTILE_SECRET_KEY?.trim() ?? "";

  if (isProductionTurnstileRuntime(env)) {
    if (!configured) {
      throw new TurnstileConfigError(
        "TURNSTILE_SECRET_KEY is required in production and cannot be empty.",
      );
    }
    if (isCloudflareTestSecretKey(configured)) {
      throw new TurnstileConfigError(
        "Refusing to run production with a Cloudflare Turnstile test secret key.",
      );
    }
    return configured;
  }

  return configured || CLOUDFLARE_TEST_SECRET_KEY_ALWAYS_PASS;
}

interface TurnstileSiteVerifyResponse {
  success?: boolean;
  "error-codes"?: string[];
  metadata?: {
    result_with_testing_key?: boolean;
  };
}

export type TurnstileFetchFn = typeof fetch;

/**
 * Verifies a Cloudflare Turnstile response token directly against Cloudflare's
 * `/turnstile/v0/siteverify` API. Contains ZERO custom bypasses or magic tokens.
 */
export async function verifyTurnstileToken(params: {
  token: string;
  remoteIp?: string | null;
  env?: NodeJS.ProcessEnv;
  fetchFn?: TurnstileFetchFn;
  timeoutMs?: number;
}): Promise<{ verified: true }> {
  const env = params.env ?? process.env;
  const secretKey = resolveTurnstileSecretKey(env);
  const token = params.token.trim();

  if (!token || token.length > INQUIRY_FIELD_LIMITS.turnstileTokenMax) {
    throw new TurnstileVerificationError("Missing or invalid Turnstile verification token.", [
      "missing-input-response",
    ]);
  }

  const formBody = new URLSearchParams();
  formBody.set("secret", secretKey);
  formBody.set("response", token);
  if (params.remoteIp) {
    formBody.set("remoteip", params.remoteIp);
  }

  const fetchImpl = params.fetchFn ?? fetch;
  const timeoutMs = params.timeoutMs ?? DEFAULT_VERIFY_TIMEOUT_MS;

  let response: Response;
  try {
    response = await fetchImpl(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formBody.toString(),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch {
    throw new TurnstileVerificationError("Security verification service is unavailable.", [
      "verify-network-error",
    ]);
  }

  if (!response.ok) {
    throw new TurnstileVerificationError("Security verification request failed.", [
      `http-${response.status}`,
    ]);
  }

  let data: TurnstileSiteVerifyResponse;
  try {
    data = (await response.json()) as TurnstileSiteVerifyResponse;
  } catch {
    throw new TurnstileVerificationError("Invalid response from security verification service.", [
      "invalid-json",
    ]);
  }

  if (isProductionTurnstileRuntime(env) && data.metadata?.result_with_testing_key === true) {
    throw new TurnstileConfigError(
      "Refusing Cloudflare Turnstile test-key verification result in production.",
    );
  }

  if (data.success !== true) {
    const errorCodes = Array.isArray(data["error-codes"]) ? data["error-codes"] : [];
    throw new TurnstileVerificationError("Turnstile verification failed.", errorCodes);
  }

  return { verified: true };
}
