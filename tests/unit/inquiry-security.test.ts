import { describe, expect, it, vi } from "vitest";
import arMessages from "../../messages/ar.json";
import enMessages from "../../messages/en.json";
import { SEED_CONTENT_BLOCKS } from "@/db/seed-data";
import { buildInquiryAlertEmail, sendInquiryAlertEmail } from "@/lib/email/resend";
import { PayloadTooLargeError, readBoundedRequestBuffer } from "@/lib/security/body-limit";
import {
  extractTrustedClientIp,
  hashClientIp,
  RateLimitConfigError,
  resolveTrustedIpHeader,
} from "@/lib/security/rate-limit";
import {
  CLOUDFLARE_TEST_SECRET_KEY_ALWAYS_PASS,
  CLOUDFLARE_TEST_SECRET_KEYS,
  CLOUDFLARE_TEST_SITE_KEY_ALWAYS_PASS,
  CLOUDFLARE_TEST_SITE_KEYS,
  resolveTurnstileSecretKey,
  resolveTurnstileSiteKey,
  TurnstileConfigError,
  TurnstileVerificationError,
  verifyTurnstileToken,
} from "@/lib/security/turnstile";
import { INQUIRY_FIELD_LIMITS, inquiryApiPayloadSchema } from "@/lib/validation/inquiry";

describe("Step 5.1 — Turnstile Strict Configuration & Verification", () => {
  it("uses official Cloudflare test keys in dev/test and CI runtimes", () => {
    const devEnv = { NODE_ENV: "development" } as unknown as NodeJS.ProcessEnv;
    expect(resolveTurnstileSiteKey(devEnv)).toBe(CLOUDFLARE_TEST_SITE_KEY_ALWAYS_PASS);
    expect(resolveTurnstileSecretKey(devEnv)).toBe(CLOUDFLARE_TEST_SECRET_KEY_ALWAYS_PASS);

    const ciProdBuildEnv = {
      NODE_ENV: "production",
      CI: "true",
      TURNSTILE_SITE_KEY: CLOUDFLARE_TEST_SITE_KEY_ALWAYS_PASS,
      TURNSTILE_SECRET_KEY: CLOUDFLARE_TEST_SECRET_KEY_ALWAYS_PASS,
    } as unknown as NodeJS.ProcessEnv;
    expect(resolveTurnstileSiteKey(ciProdBuildEnv)).toBe(CLOUDFLARE_TEST_SITE_KEY_ALWAYS_PASS);
    expect(resolveTurnstileSecretKey(ciProdBuildEnv)).toBe(CLOUDFLARE_TEST_SECRET_KEY_ALWAYS_PASS);
  });

  it("refuses to run production with missing or ANY official Cloudflare test keys", () => {
    const prodMissingEnv = { NODE_ENV: "production" } as unknown as NodeJS.ProcessEnv;
    expect(() => resolveTurnstileSiteKey(prodMissingEnv)).toThrow(TurnstileConfigError);
    expect(() => resolveTurnstileSecretKey(prodMissingEnv)).toThrow(TurnstileConfigError);

    for (const testSiteKey of CLOUDFLARE_TEST_SITE_KEYS) {
      expect(() =>
        resolveTurnstileSiteKey({
          NODE_ENV: "production",
          TURNSTILE_SITE_KEY: testSiteKey,
        } as unknown as NodeJS.ProcessEnv),
      ).toThrow(TurnstileConfigError);
    }

    for (const testSecretKey of CLOUDFLARE_TEST_SECRET_KEYS) {
      expect(() =>
        resolveTurnstileSecretKey({
          NODE_ENV: "production",
          TURNSTILE_SECRET_KEY: testSecretKey,
        } as unknown as NodeJS.ProcessEnv),
      ).toThrow(TurnstileConfigError);
    }
  });

  it("always calls Cloudflare siteverify (zero custom bypass) and rejects testing-key metadata in production", async () => {
    const mockFetch = vi.fn<typeof fetch>();

    // Empty token rejected before fetch
    await expect(
      verifyTurnstileToken({
        token: "   ",
        env: { NODE_ENV: "test" } as unknown as NodeJS.ProcessEnv,
        fetchFn: mockFetch,
      }),
    ).rejects.toThrow(TurnstileVerificationError);
    expect(mockFetch).not.toHaveBeenCalled();

    // Even a "local-dev-turnstile-token" string goes through Cloudflare siteverify (no bypass)
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: false, "error-codes": ["invalid-input-response"] }), {
        status: 200,
      }),
    );
    await expect(
      verifyTurnstileToken({
        token: "local-dev-turnstile-token",
        env: { NODE_ENV: "test" } as unknown as NodeJS.ProcessEnv,
        fetchFn: mockFetch,
      }),
    ).rejects.toThrow(TurnstileVerificationError);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Production rejects response carrying result_with_testing_key: true
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, metadata: { result_with_testing_key: true } }), {
        status: 200,
      }),
    );
    await expect(
      verifyTurnstileToken({
        token: "some-token",
        env: {
          NODE_ENV: "production",
          TURNSTILE_SECRET_KEY: "0x4AAAAAAA_real_prod_secret_key_example",
        } as unknown as NodeJS.ProcessEnv,
        fetchFn: mockFetch,
      }),
    ).rejects.toThrow(TurnstileConfigError);
  });
});

describe("Step 5.1 — Cloudflare-Only Client IP Extraction (Anti-Spoofing & Fail-Closed)", () => {
  it("ignores spoofed x-vercel-forwarded-for and other untrusted headers, reading ONLY cf-connecting-ip", () => {
    const spoofedHeaders = new Headers({
      "x-vercel-forwarded-for": "203.0.113.99",
      "x-forwarded-for": "198.51.100.1, 10.0.0.1",
      "x-real-ip": "198.51.100.2",
      forwarded: "for=198.51.100.3",
      "client-ip": "198.51.100.4",
      "true-client-ip": "198.51.100.5",
    });

    // In dev/test/CI without cf-connecting-ip, spoofed x-vercel-forwarded-for is ignored (returns null)
    expect(
      extractTrustedClientIp(spoofedHeaders, { NODE_ENV: "test" } as unknown as NodeJS.ProcessEnv),
    ).toBeNull();

    // Even when x-vercel-forwarded-for is spoofed alongside cf-connecting-ip, ONLY cf-connecting-ip is used
    const cfHeaders = new Headers({
      "x-vercel-forwarded-for": "198.51.100.88",
      "x-forwarded-for": "198.51.100.99",
      "cf-connecting-ip": "203.0.113.42",
    });
    expect(
      extractTrustedClientIp(cfHeaders, { NODE_ENV: "production" } as unknown as NodeJS.ProcessEnv),
    ).toBe("203.0.113.42");

    // Rejects comma-separated or malformed values even in cf-connecting-ip
    expect(
      extractTrustedClientIp(new Headers({ "cf-connecting-ip": "203.0.113.42, 10.0.0.1" }), {
        NODE_ENV: "test",
      } as unknown as NodeJS.ProcessEnv),
    ).toBeNull();
    expect(
      extractTrustedClientIp(new Headers({ "cf-connecting-ip": "not-an-ip" }), {
        NODE_ENV: "test",
      } as unknown as NodeJS.ProcessEnv),
    ).toBeNull();
  });

  it("fails closed in production when cf-connecting-ip is missing or invalid (even if x-vercel-forwarded-for is spoofed)", () => {
    const prodEnv = { NODE_ENV: "production" } as unknown as NodeJS.ProcessEnv;

    expect(() =>
      extractTrustedClientIp(new Headers({ "x-vercel-forwarded-for": "203.0.113.77" }), prodEnv),
    ).toThrow(RateLimitConfigError);

    expect(() => extractTrustedClientIp(new Headers(), prodEnv)).toThrow(RateLimitConfigError);

    expect(() =>
      extractTrustedClientIp(
        new Headers({ "cf-connecting-ip": "203.0.113.42, 10.0.0.1" }),
        prodEnv,
      ),
    ).toThrow(RateLimitConfigError);

    expect(() =>
      extractTrustedClientIp(new Headers({ "cf-connecting-ip": "not-an-ip" }), prodEnv),
    ).toThrow(RateLimitConfigError);
  });

  it("refuses misconfigured TRUSTED_CLIENT_IP_HEADER (including x-vercel-forwarded-for) and missing IP_HASH_SALT in production", () => {
    for (const disallowed of ["x-vercel-forwarded-for", "x-forwarded-for", "x-real-ip"]) {
      expect(() =>
        resolveTrustedIpHeader({
          TRUSTED_CLIENT_IP_HEADER: disallowed,
        } as unknown as NodeJS.ProcessEnv),
      ).toThrow(RateLimitConfigError);
    }

    expect(resolveTrustedIpHeader({} as unknown as NodeJS.ProcessEnv)).toBe("cf-connecting-ip");
    expect(
      resolveTrustedIpHeader({
        TRUSTED_CLIENT_IP_HEADER: "cf-connecting-ip",
      } as unknown as NodeJS.ProcessEnv),
    ).toBe("cf-connecting-ip");

    expect(() =>
      hashClientIp("203.0.113.42", { NODE_ENV: "production" } as unknown as NodeJS.ProcessEnv),
    ).toThrow(RateLimitConfigError);

    const hashed = hashClientIp("203.0.113.42", {
      NODE_ENV: "production",
      IP_HASH_SALT: "test-salt-value",
    } as unknown as NodeJS.ProcessEnv);
    expect(hashed).toMatch(/^[a-f0-9]{64}$/);
    expect(hashed).not.toContain("203.0.113.42");
  });
});

describe("Step 5.1 — Bounded Stream Request Size Cap & Field Length Limits", () => {
  it("aborts and cancels chunked streams without Content-Length when actual bytes exceed maxBytes", async () => {
    let chunksPulled = 0;
    let streamCancelled = false;

    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksPulled += 1;
        if (chunksPulled > 10) {
          controller.close();
          return;
        }
        controller.enqueue(new Uint8Array(64).fill(65));
      },
      cancel() {
        streamCancelled = true;
      },
    });

    const req = new Request("http://127.0.0.1:3000/api/inquiries", {
      method: "POST",
      body: stream,
      // @ts-expect-error Node/Undici duplex option for streaming request bodies
      duplex: "half",
    });

    await expect(readBoundedRequestBuffer(req, 150)).rejects.toThrow(PayloadTooLargeError);
    expect(streamCancelled).toBe(true);
    expect(chunksPulled).toBeLessThan(10);
  });

  it("aborts streams that lie with a spoofed small Content-Length header", async () => {
    let chunksPulled = 0;
    let streamCancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksPulled += 1;
        if (chunksPulled > 5) {
          controller.close();
          return;
        }
        controller.enqueue(new Uint8Array(60).fill(66));
      },
      cancel() {
        streamCancelled = true;
      },
    });

    const req = new Request("http://127.0.0.1:3000/api/inquiries", {
      method: "POST",
      headers: { "content-length": "10" },
      body: stream,
      // @ts-expect-error Node/Undici duplex option for streaming request bodies
      duplex: "half",
    });

    await expect(readBoundedRequestBuffer(req, 100)).rejects.toThrow(PayloadTooLargeError);
    expect(streamCancelled).toBe(true);
    expect(chunksPulled).toBeLessThan(5);
  });

  it("enforces strict length limits on every inquiry text field and rejects extra fields", () => {
    const validBase = {
      inquiryType: "quote" as const,
      locale: "en" as const,
      fullName: "Synthetic Tester",
      companyName: "Synthetic Builders LLC",
      phone: "+968 9123 4567",
      email: "synthetic@example.invalid",
      subjectOrCategory: "Road paving RFQ",
      message: "Requesting a quotation for synthetic civil infrastructure work.",
      consentAccepted: true as const,
    };

    expect(inquiryApiPayloadSchema.safeParse(validBase).success).toBe(true);

    expect(
      inquiryApiPayloadSchema.safeParse({
        ...validBase,
        fullName: "A".repeat(INQUIRY_FIELD_LIMITS.fullNameMax + 1),
      }).success,
    ).toBe(false);

    expect(
      inquiryApiPayloadSchema.safeParse({
        ...validBase,
        companyName: "B".repeat(INQUIRY_FIELD_LIMITS.companyNameMax + 1),
      }).success,
    ).toBe(false);

    expect(
      inquiryApiPayloadSchema.safeParse({
        ...validBase,
        phone: `+968 ${"9".repeat(INQUIRY_FIELD_LIMITS.phoneMax)}`,
      }).success,
    ).toBe(false);

    expect(
      inquiryApiPayloadSchema.safeParse({
        ...validBase,
        email: `${"a".repeat(INQUIRY_FIELD_LIMITS.emailMax)}@example.invalid`,
      }).success,
    ).toBe(false);

    expect(
      inquiryApiPayloadSchema.safeParse({
        ...validBase,
        subjectOrCategory: "C".repeat(INQUIRY_FIELD_LIMITS.subjectOrCategoryMax + 1),
      }).success,
    ).toBe(false);

    expect(
      inquiryApiPayloadSchema.safeParse({
        ...validBase,
        message: "D".repeat(INQUIRY_FIELD_LIMITS.messageMax + 1),
      }).success,
    ).toBe(false);

    expect(
      inquiryApiPayloadSchema.safeParse({
        ...validBase,
        unexpectedField: "should-fail-strict-mode",
      }).success,
    ).toBe(false);
  });
});

describe("Step 5.1 — PII-Free Resend Alert Email & Timeout Isolation", () => {
  it("contains ONLY inquiry type, ID, and admin link (no name, phone, email, or message)", () => {
    const email = buildInquiryAlertEmail({
      inquiryId: "11111111-2222-4333-8444-555555555555",
      inquiryType: "career",
      from: "no-reply@example.com",
      to: "staff@example.com",
      env: { BETTER_AUTH_URL: "https://altalluq.om" } as unknown as NodeJS.ProcessEnv,
    });

    expect(email.subject).toContain("career");
    expect(email.subject).toContain("11111111-2222-4333-8444-555555555555");
    expect(email.text).toContain("career");
    expect(email.text).toContain("11111111-2222-4333-8444-555555555555");
    expect(email.text).toContain("https://altalluq.om/admin/inquiries");
    expect(email.html).toContain("https://altalluq.om/admin/inquiries");
  });

  it("absorbs Resend API errors, thrown exceptions, and timeouts without throwing", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    try {
      const apiErrorRes = await sendInquiryAlertEmail({
        inquiryId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        inquiryType: "quote",
        sender: {
          send: async () => ({ data: null, error: { message: "Resend 500 error" } }),
        },
      });
      expect(apiErrorRes.status).toBe("failed");

      const thrownRes = await sendInquiryAlertEmail({
        inquiryId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        inquiryType: "vendor",
        sender: {
          send: async () => {
            throw new Error("Network reset");
          },
        },
      });
      expect(thrownRes.status).toBe("failed");

      const timeoutRes = await sendInquiryAlertEmail({
        inquiryId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        inquiryType: "career",
        timeoutMs: 30,
        sender: {
          send: () => new Promise(() => undefined), // Never resolves
        },
      });
      expect(timeoutRes.status).toBe("failed");
    } finally {
      consoleSpy.mockRestore();
    }
  });
});

describe("Step 5.1 — Privacy Policy & Consent Disclosure Alignment", () => {
  it("accurately discloses every storage location, cross-border processor, HMAC-SHA-256, retention, and backup erasure rule in AR and EN", () => {
    const policyBlock = SEED_CONTENT_BLOCKS.find((b) => b.sectionKey === "privacy_policy");
    expect(policyBlock).toBeDefined();

    for (const text of [policyBlock!.bodyEn, policyBlock!.bodyAr]) {
      expect(text).toContain("PostgreSQL");
      expect(text).toContain("Cloudflare Proxy & Tunnel");
      expect(text).toContain("Cloudflare R2");
      expect(text).toContain("Cloudflare Turnstile");
      expect(text).toContain("Resend");
      expect(text).toContain("HMAC-SHA-256");
      expect(text).toContain("12");
      expect(text).toContain("24");
      expect(text).toContain("30");
      expect(text.toLowerCase()).not.toContain("one-way");
      expect(text).not.toContain("غير قابلة للعكس");
      expect(text.toLowerCase()).not.toContain("by submitting");
      expect(text).not.toContain("Neon PostgreSQL");
      expect(text).not.toContain("Vercel");
    }

    for (const consent of [enMessages.inquiry.pdplConsent, arMessages.inquiry.pdplConsent]) {
      expect(consent).toContain("PostgreSQL");
      expect(consent).toContain("Cloudflare Proxy & Tunnel");
      expect(consent).toContain("Cloudflare R2");
      expect(consent).toContain("Cloudflare Turnstile");
      expect(consent).toContain("Resend");
      expect(consent).not.toContain("Neon PostgreSQL");
      expect(consent).not.toContain("Vercel");
    }

    expect(enMessages.inquiry.pdplConsent).toContain("outside the Sultanate of Oman");
    expect(arMessages.inquiry.pdplConsent).toContain("خارج سلطنة عُمان");

    expect(enMessages.privacy.processors.hostTitle).toContain("PostgreSQL");
    expect(enMessages.privacy.processors.hostDesc).toContain("HMAC-SHA-256");
    expect(enMessages.privacy.processors.hostDesc.toLowerCase()).not.toContain("one-way");
    expect(enMessages.privacy.processors.cloudflareTunnelTitle).toContain("Cloudflare");
    expect(enMessages.privacy.processors.r2Title).toContain("Cloudflare R2");
    expect(enMessages.privacy.processors.r2Desc).toContain("30 days");
    expect(enMessages.privacy.processors.turnstileTitle).toContain("Cloudflare Turnstile");
    expect(enMessages.privacy.processors.resendTitle).toContain("Resend");
    expect(enMessages.privacy.processors.resendDesc).toContain("never sent to Resend");

    expect(arMessages.privacy.processors.hostTitle).toContain("PostgreSQL");
    expect(arMessages.privacy.processors.hostDesc).toContain("HMAC-SHA-256");
    expect(arMessages.privacy.processors.hostDesc).not.toContain("غير قابلة للعكس");
    expect(arMessages.privacy.processors.cloudflareTunnelTitle).toContain("Cloudflare");
    expect(arMessages.privacy.processors.r2Title).toContain("Cloudflare R2");
    expect(arMessages.privacy.processors.r2Desc).toContain("30");
    expect(arMessages.privacy.processors.turnstileTitle).toContain("Cloudflare Turnstile");
    expect(arMessages.privacy.processors.resendTitle).toContain("Resend");
  });
});
