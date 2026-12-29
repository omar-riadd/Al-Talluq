import crypto from "node:crypto";
import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { MAX_INQUIRY_JSON_BYTES, POST as postInquiryRoute } from "@/app/api/inquiries/route";
import { db } from "@/db";
import { services } from "@/db/schema/cms";
import { mediaAssets } from "@/db/schema/media";
import { inquiries, rateLimits } from "@/db/schema/ops";
import { runSeed } from "@/db/seed";
import type { InquiryAlertEmailPayload } from "@/lib/email/resend";
import { InquiryValidationError, submitPublicInquiry } from "@/lib/inquiries/submit";
import {
  hashClientIp,
  RateLimitConfigError,
  RateLimitExceededError,
} from "@/lib/security/rate-limit";
import {
  CLOUDFLARE_TEST_SECRET_KEY_ALWAYS_PASS,
  TurnstileVerificationError,
} from "@/lib/security/turnstile";
import { MediaValidationError } from "@/lib/storage/media-processor";
import { deleteStorageObject, getStorageObjectBuffer } from "@/lib/storage/r2";
import { MAX_CV_SIZE_BYTES, PDPL_CONSENT_VERSION } from "@/lib/validation/inquiry";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const runId = crypto.randomBytes(4).toString("hex");
const TEST_SALT = `test-salt-${runId}`;

const createdInquiryIds: string[] = [];
const createdMediaIds: string[] = [];
const createdStorageKeys: string[] = [];
const createdRateLimitKeys: string[] = [];
let publishedServiceId = "";
let draftServiceId = "";

const SYNTHETIC_PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");

function makeSuccessTurnstileFetch(): typeof fetch {
  return vi.fn<typeof fetch>(async () => {
    return new Response(
      JSON.stringify({
        success: true,
        "error-codes": [],
        metadata: { result_with_testing_key: true },
      }),
      { status: 200 },
    );
  });
}

function makeFailedTurnstileFetch(): typeof fetch {
  return vi.fn<typeof fetch>(async () => {
    return new Response(
      JSON.stringify({ success: false, "error-codes": ["invalid-input-response"] }),
      { status: 200 },
    );
  });
}

function makeTestEnv(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    NODE_ENV: "test",
    IP_HASH_SALT: TEST_SALT,
    TURNSTILE_SECRET_KEY: CLOUDFLARE_TEST_SECRET_KEY_ALWAYS_PASS,
    BETTER_AUTH_URL: "http://127.0.0.1:3000",
  };
}

describe.skipIf(!hasDatabase)("Step 5.1 — Public Inquiry API Integration", () => {
  beforeAll(async () => {
    await runSeed(process.env.DATABASE_URL!);

    const [pubService] = await db
      .select({ id: services.id })
      .from(services)
      .where(eq(services.publicationStatus, "published"))
      .limit(1);
    publishedServiceId = pubService!.id;

    // Create a temporary draft service to verify unpublished serviceId rejection
    const [draftSvc] = await db
      .insert(services)
      .values({
        slug: `draft-inquiry-test-${runId}`,
        pillarCode: "construction",
        titleAr: "خدمة مسودة للاختبار",
        titleEn: "Draft Test Service",
        summaryAr: "ملخص مسودة",
        summaryEn: "Draft summary",
        publicationStatus: "draft",
        isPlaceholder: true,
      })
      .returning({ id: services.id });
    draftServiceId = draftSvc!.id;
  });

  afterAll(async () => {
    if (createdInquiryIds.length > 0) {
      await db.delete(inquiries).where(inArray(inquiries.id, createdInquiryIds));
    }
    if (createdMediaIds.length > 0) {
      await db.delete(mediaAssets).where(inArray(mediaAssets.id, createdMediaIds));
    }
    for (const key of createdStorageKeys) {
      await deleteStorageObject({ visibility: "private", storageKey: key }).catch(() => undefined);
    }
    if (createdRateLimitKeys.length > 0) {
      await db.delete(rateLimits).where(inArray(rateLimits.key, createdRateLimitKeys));
    }
    if (draftServiceId) {
      await db.delete(services).where(eq(services.id, draftServiceId));
    }
    await db.delete(rateLimits).where(like(rateLimits.key, "inquiry:%"));
  });

  it("persists a valid quote inquiry with PDPL consent, hashed IP, and sends PII-free Resend alert", async () => {
    const env = makeTestEnv();
    const clientIp = "203.0.113.10";
    const ipHash = hashClientIp(clientIp, env);
    createdRateLimitKeys.push(`inquiry:${ipHash}`);

    const sentPayloads: InquiryAlertEmailPayload[] = [];
    const turnstileFetch = makeSuccessTurnstileFetch();

    const result = await submitPublicInquiry(
      {
        inquiryType: "quote",
        locale: "en",
        fullName: "Synthetic Applicant Alpha",
        companyName: "Synthetic Contracting Co.",
        phone: "+968 9000 0001",
        email: "synthetic-alpha@example.invalid",
        serviceId: publishedServiceId,
        subjectOrCategory: "Synthetic RFQ Scope",
        message: "Synthetic quotation request details for automated integration testing.",
        consentAccepted: true,
        turnstileToken: "valid-turnstile-token",
      },
      {
        headers: new Headers({ "cf-connecting-ip": clientIp }),
        env,
        turnstileFetch,
        emailSender: {
          send: async (payload) => {
            sentPayloads.push(payload);
            return { data: { id: "msg_test_1" }, error: null };
          },
        },
      },
    );

    createdInquiryIds.push(result.id);
    expect(result.inquiryType).toBe("quote");
    expect(result.attachmentMediaId).toBeNull();
    expect(result.notification.status).toBe("sent");

    // Verify DB persistence & non-raw IP hash
    const [saved] = await db.select().from(inquiries).where(eq(inquiries.id, result.id)).limit(1);
    expect(saved).toBeDefined();
    expect(saved!.consentVersion).toBe(PDPL_CONSENT_VERSION);
    expect(saved!.consentAcceptedAt).toBeInstanceOf(Date);
    expect(saved!.ipHash).toBe(ipHash);
    expect(saved!.ipHash).not.toContain(clientIp);
    expect(saved!.serviceId).toBe(publishedServiceId);

    // Verify Resend email contains ONLY type, ID, and admin link — ZERO PII!
    expect(sentPayloads).toHaveLength(1);
    const emailPayload = sentPayloads[0]!;
    const combined = `${emailPayload.subject}\n${emailPayload.text}\n${emailPayload.html}`;
    expect(combined).toContain("quote");
    expect(combined).toContain(result.id);
    expect(combined).toContain("/admin/inquiries");
    expect(combined).not.toContain("Synthetic Applicant Alpha");
    expect(combined).not.toContain("Synthetic Contracting Co.");
    expect(combined).not.toContain("+968 9000 0001");
    expect(combined).not.toContain("synthetic-alpha@example.invalid");
    expect(combined).not.toContain("Synthetic quotation request details");
  });

  it("uploads a valid Career PDF CV to isolated private storage (publicUrl = NULL) and links it", async () => {
    const env = makeTestEnv();
    const clientIp = "203.0.113.11";
    createdRateLimitKeys.push(`inquiry:${hashClientIp(clientIp, env)}`);

    const result = await submitPublicInquiry(
      {
        inquiryType: "career",
        locale: "ar",
        fullName: "متقدم تجريبي للاختبار",
        phone: "+968 9000 0002",
        subjectOrCategory: "Site Engineer",
        message: "طلب توظيف تجريبي مرفق به سيرة ذاتية بصيغة PDF للاختبار الآلي.",
        consentAccepted: true,
        turnstileToken: "valid-turnstile-token",
        cvFile: { buffer: SYNTHETIC_PDF, originalName: "synthetic-cv.pdf" },
      },
      {
        headers: new Headers({ "cf-connecting-ip": clientIp }),
        env,
        turnstileFetch: makeSuccessTurnstileFetch(),
      },
    );

    createdInquiryIds.push(result.id);
    expect(result.attachmentMediaId).toBeTruthy();
    createdMediaIds.push(result.attachmentMediaId!);

    const [asset] = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, result.attachmentMediaId!))
      .limit(1);
    expect(asset).toBeDefined();
    expect(asset!.bucketVisibility).toBe("private");
    expect(asset!.publicUrl).toBeNull();
    expect(asset!.mimeType).toBe("application/pdf");
    expect(asset!.sourceOrigin).toBe("attachment");
    createdStorageKeys.push(asset!.storageKey);

    const storedBytes = await getStorageObjectBuffer({
      visibility: "private",
      storageKey: asset!.storageKey,
    });
    expect(storedBytes.equals(SYNTHETIC_PDF)).toBe(true);
  });

  it("succeeds and persists inquiry even when Resend throws or times out", async () => {
    const env = makeTestEnv();
    const clientIp = "203.0.113.12";
    createdRateLimitKeys.push(`inquiry:${hashClientIp(clientIp, env)}`);
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);

    try {
      const resThrown = await submitPublicInquiry(
        {
          inquiryType: "vendor",
          locale: "en",
          fullName: "Synthetic Vendor One",
          email: "vendor-one@example.invalid",
          message: "Vendor registration synthetic test with failing Resend call.",
          consentAccepted: true,
          turnstileToken: "valid-turnstile-token",
        },
        {
          headers: new Headers({ "cf-connecting-ip": clientIp }),
          env,
          turnstileFetch: makeSuccessTurnstileFetch(),
          emailSender: {
            send: async () => {
              throw new Error("Simulated Resend outage");
            },
          },
        },
      );
      createdInquiryIds.push(resThrown.id);
      expect(resThrown.notification.status).toBe("failed");

      const resTimeout = await submitPublicInquiry(
        {
          inquiryType: "vendor",
          locale: "en",
          fullName: "Synthetic Vendor Two",
          email: "vendor-two@example.invalid",
          message: "Vendor registration synthetic test with timed-out Resend call.",
          consentAccepted: true,
          turnstileToken: "valid-turnstile-token",
        },
        {
          headers: new Headers({ "cf-connecting-ip": clientIp }),
          env,
          turnstileFetch: makeSuccessTurnstileFetch(),
          emailTimeoutMs: 25,
          emailSender: {
            send: () => new Promise(() => undefined),
          },
        },
      );
      createdInquiryIds.push(resTimeout.id);
      expect(resTimeout.notification.status).toBe("failed");

      const savedRows = await db
        .select({ id: inquiries.id })
        .from(inquiries)
        .where(inArray(inquiries.id, [resThrown.id, resTimeout.id]));
      expect(savedRows).toHaveLength(2);
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it("rejects failed Turnstile BEFORE touching PostgreSQL rate_limits or inquiries", async () => {
    const env = makeTestEnv();
    const clientIp = "203.0.113.13";
    const key = `inquiry:${hashClientIp(clientIp, env)}`;

    await expect(
      submitPublicInquiry(
        {
          inquiryType: "quote",
          locale: "en",
          fullName: "Bot User",
          email: "bot@example.invalid",
          message: "Automated spam inquiry that must be blocked before DB.",
          consentAccepted: true,
          turnstileToken: "bad-token",
        },
        {
          headers: new Headers({ "cf-connecting-ip": clientIp }),
          env,
          turnstileFetch: makeFailedTurnstileFetch(),
        },
      ),
    ).rejects.toThrow(TurnstileVerificationError);

    // Rate limit table must NOT have been touched for this IP
    const rlRows = await db.select().from(rateLimits).where(eq(rateLimits.key, key));
    expect(rlRows).toHaveLength(0);
  });

  it("enforces atomic PG rate limit (429) and ignores spoofed x-vercel-forwarded-for / X-Forwarded-For / X-Real-IP", async () => {
    const env = makeTestEnv();
    // No trusted Cloudflare header (cf-connecting-ip absent); visitor tries rotating spoofed headers including x-vercel-forwarded-for
    const sharedKey = `inquiry:${hashClientIp(null, env)}`;
    await db.delete(rateLimits).where(eq(rateLimits.key, sharedKey));
    createdRateLimitKeys.push(sharedKey);

    const baseNow = new Date("2026-12-29T12:00:00.000Z");

    for (let i = 1; i <= 5; i += 1) {
      const res = await submitPublicInquiry(
        {
          inquiryType: "general",
          locale: "en",
          fullName: `Synthetic Burst ${i}`,
          email: `burst-${i}@example.invalid`,
          message: `Synthetic rate limit request number ${i} testing spoofed headers.`,
          consentAccepted: true,
          turnstileToken: "valid-token",
        },
        {
          headers: new Headers({
            "x-vercel-forwarded-for": `203.0.113.${i}`,
            "x-forwarded-for": `198.51.100.${i}`,
            "x-real-ip": `198.51.100.${i + 50}`,
          }),
          env,
          now: baseNow,
          turnstileFetch: makeSuccessTurnstileFetch(),
        },
      );
      createdInquiryIds.push(res.id);
    }

    // 6th request with brand-new spoofed x-vercel-forwarded-for & X-Forwarded-For MUST STILL get 429!
    await expect(
      submitPublicInquiry(
        {
          inquiryType: "general",
          locale: "en",
          fullName: "Synthetic Burst 6",
          email: "burst-6@example.invalid",
          message: "Sixth burst request attempting to bypass rate limit via spoofed headers.",
          consentAccepted: true,
          turnstileToken: "valid-token",
        },
        {
          headers: new Headers({
            "x-vercel-forwarded-for": "203.0.113.250",
            "x-forwarded-for": "198.51.100.250",
            "x-real-ip": "198.51.100.251",
          }),
          env,
          now: baseNow,
          turnstileFetch: makeSuccessTurnstileFetch(),
        },
      ),
    ).rejects.toThrow(RateLimitExceededError);

    // After 15 minutes + 1s, window resets cleanly
    const afterExpiry = new Date(baseNow.getTime() + 15 * 60 * 1000 + 1000);
    const afterReset = await submitPublicInquiry(
      {
        inquiryType: "general",
        locale: "en",
        fullName: "Synthetic After Expiry",
        email: "after-expiry@example.invalid",
        message: "Request after sliding window expiry should succeed cleanly.",
        consentAccepted: true,
        turnstileToken: "valid-token",
      },
      {
        headers: new Headers(),
        env,
        now: afterExpiry,
        turnstileFetch: makeSuccessTurnstileFetch(),
      },
    );
    createdInquiryIds.push(afterReset.id);
  });

  it("fails closed in production before Turnstile or DB when cf-connecting-ip is missing (even with spoofed x-vercel-forwarded-for)", async () => {
    const prodEnv = {
      NODE_ENV: "production",
      IP_HASH_SALT: TEST_SALT,
      TURNSTILE_SITE_KEY: "0x4AAAAAAAProdSiteKey0123456789",
      TURNSTILE_SECRET_KEY: "0x4AAAAAAAProdSecretKey0123456789ABCDEF",
    } as unknown as NodeJS.ProcessEnv;
    const turnstileFetch = makeSuccessTurnstileFetch();

    await expect(
      submitPublicInquiry(
        {
          inquiryType: "quote",
          locale: "en",
          fullName: "Direct Unproxied Probe",
          email: "probe@example.invalid",
          message: "Direct request missing cf-connecting-ip with spoofed x-vercel-forwarded-for.",
          consentAccepted: true,
          turnstileToken: "valid-token",
        },
        {
          headers: new Headers({ "x-vercel-forwarded-for": "203.0.113.99" }),
          env: prodEnv,
          turnstileFetch,
        },
      ),
    ).rejects.toThrow(RateLimitConfigError);

    expect(turnstileFetch).not.toHaveBeenCalled();
  });

  it("rejects missing PDPL consent, non-PDF / SVG files, > 4 MB files, draft services, and non-career CVs", async () => {
    const env = makeTestEnv();

    // Missing PDPL consent
    const ipConsent = "203.0.113.20";
    createdRateLimitKeys.push(`inquiry:${hashClientIp(ipConsent, env)}`);
    await expect(
      submitPublicInquiry(
        {
          inquiryType: "quote",
          locale: "en",
          fullName: "No Consent User",
          email: "noconsent@example.invalid",
          message: "Missing consent must be rejected with 400.",
          consentAccepted: false,
          turnstileToken: "valid-token",
        },
        {
          headers: new Headers({ "cf-connecting-ip": ipConsent }),
          env,
          turnstileFetch: makeSuccessTurnstileFetch(),
        },
      ),
    ).rejects.toThrow(InquiryValidationError);

    // Draft serviceId rejected
    await expect(
      submitPublicInquiry(
        {
          inquiryType: "quote",
          locale: "en",
          fullName: "Draft Service User",
          email: "draftsvc@example.invalid",
          serviceId: draftServiceId,
          message: "Attempting to attach an unpublished draft service ID.",
          consentAccepted: true,
          turnstileToken: "valid-token",
        },
        {
          headers: new Headers({ "cf-connecting-ip": ipConsent }),
          env,
          turnstileFetch: makeSuccessTurnstileFetch(),
        },
      ),
    ).rejects.toThrow(InquiryValidationError);

    // Non-PDF SVG disguised as .pdf rejected
    const ipFiles = "203.0.113.21";
    createdRateLimitKeys.push(`inquiry:${hashClientIp(ipFiles, env)}`);
    await expect(
      submitPublicInquiry(
        {
          inquiryType: "career",
          locale: "en",
          fullName: "Fake PDF User",
          email: "fakepdf@example.invalid",
          message: "Uploading SVG bytes disguised as a PDF attachment.",
          consentAccepted: true,
          turnstileToken: "valid-token",
          cvFile: {
            buffer: Buffer.from("<svg><script>alert(1)</script></svg>"),
            originalName: "cv.pdf",
          },
        },
        {
          headers: new Headers({ "cf-connecting-ip": ipFiles }),
          env,
          turnstileFetch: makeSuccessTurnstileFetch(),
        },
      ),
    ).rejects.toThrow(MediaValidationError);

    // > 4 MB PDF rejected (400 FILE_TOO_LARGE)
    const oversizedPdf = Buffer.concat([SYNTHETIC_PDF, Buffer.alloc(MAX_CV_SIZE_BYTES + 1024)]);
    await expect(
      submitPublicInquiry(
        {
          inquiryType: "career",
          locale: "en",
          fullName: "Large PDF User",
          email: "largepdf@example.invalid",
          message: "Uploading a PDF slightly over the 4 MB server limit.",
          consentAccepted: true,
          turnstileToken: "valid-token",
          cvFile: { buffer: oversizedPdf, originalName: "huge.pdf" },
        },
        {
          headers: new Headers({ "cf-connecting-ip": ipFiles }),
          env,
          turnstileFetch: makeSuccessTurnstileFetch(),
        },
      ),
    ).rejects.toThrow(MediaValidationError);

    // File attached to non-career tab rejected
    await expect(
      submitPublicInquiry(
        {
          inquiryType: "quote",
          locale: "en",
          fullName: "Quote With File",
          email: "quotefile@example.invalid",
          message: "Trying to upload a CV attachment on the Quote tab.",
          consentAccepted: true,
          turnstileToken: "valid-token",
          cvFile: { buffer: SYNTHETIC_PDF, originalName: "cv.pdf" },
        },
        {
          headers: new Headers({ "cf-connecting-ip": ipFiles }),
          env,
          turnstileFetch: makeSuccessTurnstileFetch(),
        },
      ),
    ).rejects.toThrow(InquiryValidationError);
  });

  it("route handler enforces same-origin (403) and streaming body size cap (413) with spoofed Content-Length", async () => {
    // Cross-origin POST -> 403
    const crossOriginReq = new Request("http://127.0.0.1:3000/api/inquiries", {
      method: "POST",
      headers: {
        origin: "https://evil.example",
        "content-type": "application/json",
      },
      body: JSON.stringify({}),
    });
    const crossOriginRes = await postInquiryRoute(crossOriginReq);
    expect(crossOriginRes.status).toBe(403);

    // Oversized JSON stream with spoofed small Content-Length -> 413 PAYLOAD_TOO_LARGE
    const oversizedJsonStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_INQUIRY_JSON_BYTES + 2048).fill(97));
        controller.close();
      },
    });
    const oversizedReq = new Request("http://127.0.0.1:3000/api/inquiries", {
      method: "POST",
      headers: {
        origin: "http://127.0.0.1:3000",
        "content-type": "application/json",
        "content-length": "50",
      },
      body: oversizedJsonStream,
      // @ts-expect-error Node/Undici duplex option for streaming request bodies
      duplex: "half",
    });
    const oversizedRes = await postInquiryRoute(oversizedReq);
    expect(oversizedRes.status).toBe(413);
    const body = (await oversizedRes.json()) as { code?: string };
    expect(body.code).toBe("PAYLOAD_TOO_LARGE");
  });
});
