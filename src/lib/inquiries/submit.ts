import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { services } from "@/db/schema/cms";
import { mediaAssets } from "@/db/schema/media";
import { inquiries } from "@/db/schema/ops";
import {
  sendInquiryAlertEmail,
  type InquiryNotificationResult,
  type ResendEmailSender,
} from "@/lib/email/resend";
import {
  DEFAULT_INQUIRY_RATE_LIMIT_MAX,
  DEFAULT_INQUIRY_RATE_LIMIT_WINDOW_MS,
  enforceRateLimit,
  extractTrustedClientIp,
  hashClientIp,
} from "@/lib/security/rate-limit";
import { verifyTurnstileToken, type TurnstileFetchFn } from "@/lib/security/turnstile";
import { MediaValidationError, validatePdfBuffer } from "@/lib/storage/media-processor";
import { buildStorageKey, deleteStorageObject, putStorageObject } from "@/lib/storage/r2";
import {
  inquiryApiPayloadSchema,
  MAX_CV_SIZE_BYTES,
  PDPL_CONSENT_VERSION,
} from "@/lib/validation/inquiry";

export class InquiryValidationError extends Error {
  readonly status = 400 as const;
  readonly code: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(code: string, message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = "InquiryValidationError";
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

/** PostgreSQL text cannot hold NUL characters; drop them instead of failing the whole form. */
function stripNul(value: unknown): unknown {
  return typeof value === "string" ? value.replaceAll("\u0000", "") : value;
}

export interface RawInquirySubmission {
  inquiryType: unknown;
  locale?: unknown;
  fullName: unknown;
  companyName?: unknown;
  phone?: unknown;
  email?: unknown;
  serviceId?: unknown;
  subjectOrCategory?: unknown;
  message: unknown;
  consentAccepted: unknown;
  turnstileToken: unknown;
  cvFile?: {
    buffer: Buffer;
    originalName?: string;
  } | null;
}

export interface SubmitInquiryOptions {
  headers: Headers;
  env?: NodeJS.ProcessEnv;
  now?: Date;
  turnstileFetch?: TurnstileFetchFn;
  emailSender?: ResendEmailSender;
  emailTimeoutMs?: number;
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
}

export interface SubmitInquiryResult {
  id: string;
  inquiryType: "quote" | "vendor" | "career" | "general";
  attachmentMediaId: string | null;
  notification: InquiryNotificationResult;
}

/**
 * Public Inquiry Submission Pipeline (Step 5.1):
 * 1. Verify Cloudflare Turnstile token server-side FIRST (before touching PostgreSQL).
 * 2. Enforce atomic PostgreSQL rate limit keyed by salted hash of platform-only client IP.
 * 3. Validate all fields with strict Zod bounds + explicit Oman PDPL consent.
 * 4. Validate optional Career PDF CV (<= 4 MB, `%PDF-` magic bytes) and upload to isolated private EU R2.
 * 5. Persist `media_assets` + `inquiries` in one DB transaction (cleaning up R2 object on DB failure).
 * 6. Send PII-free Resend staff alert (timeout/failure isolated so visitor response still succeeds).
 */
export async function submitPublicInquiry(
  raw: RawInquirySubmission,
  options: SubmitInquiryOptions,
): Promise<SubmitInquiryResult> {
  const env = options.env ?? process.env;
  const now = options.now ?? new Date();

  // Extract client IP strictly from the hosting-platform header (never visitor-spoofable headers)
  const trustedIp = extractTrustedClientIp(options.headers, env);

  // 1. Verify Cloudflare Turnstile BEFORE touching PostgreSQL
  const turnstileToken = typeof raw.turnstileToken === "string" ? raw.turnstileToken : "";
  await verifyTurnstileToken({
    token: turnstileToken,
    remoteIp: trustedIp,
    env,
    fetchFn: options.turnstileFetch,
  });

  // 2. Enforce atomic PostgreSQL sliding-window rate limit (salted IP hash)
  const ipHash = hashClientIp(trustedIp, env);
  await enforceRateLimit({
    key: `inquiry:${ipHash}`,
    maxRequests: options.rateLimitMax ?? DEFAULT_INQUIRY_RATE_LIMIT_MAX,
    windowMs: options.rateLimitWindowMs ?? DEFAULT_INQUIRY_RATE_LIMIT_WINDOW_MS,
    now,
  });

  // 3. Validate payload with strict Zod length limits & explicit PDPL consent
  const parsedResult = inquiryApiPayloadSchema.safeParse({
    inquiryType: raw.inquiryType,
    locale: raw.locale ?? "ar",
    fullName: stripNul(raw.fullName),
    companyName: stripNul(raw.companyName),
    phone: stripNul(raw.phone),
    email: stripNul(raw.email),
    serviceId: raw.serviceId,
    subjectOrCategory: stripNul(raw.subjectOrCategory),
    message: stripNul(raw.message),
    consentAccepted: raw.consentAccepted,
  });

  if (!parsedResult.success) {
    const fieldErrors: Record<string, string> = {};
    let primaryCode = "VALIDATION_ERROR";

    for (const issue of parsedResult.error.issues) {
      const pathKey = issue.path.join(".") || "form";
      if (!fieldErrors[pathKey]) {
        fieldErrors[pathKey] = issue.message;
      }
      if (pathKey === "consentAccepted" || issue.message === "consentRequired") {
        primaryCode = "CONSENT_REQUIRED";
      }
    }

    throw new InquiryValidationError(
      primaryCode,
      primaryCode === "CONSENT_REQUIRED"
        ? "Explicit privacy and data processing consent is required."
        : "Inquiry validation failed.",
      fieldErrors,
    );
  }

  const payload = parsedResult.data;

  // Verify optional serviceId references an actually published service
  let verifiedServiceId: string | null = null;
  if (payload.serviceId) {
    const [svc] = await db
      .select({ id: services.id })
      .from(services)
      .where(and(eq(services.id, payload.serviceId), eq(services.publicationStatus, "published")))
      .limit(1);

    if (!svc) {
      throw new InquiryValidationError("INVALID_SERVICE", "Selected service is not available.", {
        serviceId: "invalidService",
      });
    }
    verifiedServiceId = svc.id;
  }

  // 4. Validate & upload optional Career PDF CV to private EU R2 bucket
  let uploadedCv: { storageKey: string; sizeBytes: number } | null = null;
  if (raw.cvFile) {
    if (payload.inquiryType !== "career") {
      throw new InquiryValidationError(
        "UNEXPECTED_ATTACHMENT",
        "CV attachment is only accepted for career inquiries.",
      );
    }

    validatePdfBuffer(raw.cvFile.buffer, MAX_CV_SIZE_BYTES);

    const storageKey = buildStorageKey("private", "pdf");
    const { publicUrl } = await putStorageObject({
      visibility: "private",
      storageKey,
      body: raw.cvFile.buffer,
      contentType: "application/pdf",
    });

    if (publicUrl !== null) {
      // Defense-in-depth: private CV objects must NEVER have a public URL
      await deleteStorageObject({ visibility: "private", storageKey }).catch(() => undefined);
      throw new MediaValidationError(
        "PRIVATE_STORAGE_INVARIANT",
        "Private attachment unexpectedly received a public URL.",
      );
    }

    uploadedCv = {
      storageKey,
      sizeBytes: raw.cvFile.buffer.byteLength,
    };
  }

  // 5. Persist private media_assets row + inquiries row atomically; roll back R2 object if DB fails
  let createdId: string;
  let attachmentMediaId: string | null = null;

  try {
    const saved = await db.transaction(async (tx) => {
      let mediaId: string | null = null;

      if (uploadedCv) {
        const [asset] = await tx
          .insert(mediaAssets)
          .values({
            storageKey: uploadedCv.storageKey,
            bucketVisibility: "private",
            publicUrl: null,
            mimeType: "application/pdf",
            width: null,
            height: null,
            sizeBytes: uploadedCv.sizeBytes,
            altAr: "",
            altEn: "",
            sourceOrigin: "attachment",
          })
          .returning({ id: mediaAssets.id });

        mediaId = asset!.id;
      }

      const [inquiry] = await tx
        .insert(inquiries)
        .values({
          inquiryType: payload.inquiryType,
          locale: payload.locale,
          fullName: payload.fullName,
          companyName: payload.companyName ?? null,
          phone: payload.phone ?? null,
          email: payload.email ?? null,
          serviceId: verifiedServiceId,
          subjectOrCategory: payload.subjectOrCategory ?? null,
          extraFields: {},
          message: payload.message,
          attachmentMediaId: mediaId,
          consentAcceptedAt: now,
          consentVersion: PDPL_CONSENT_VERSION,
          status: "new",
          archivedAt: null,
          internalNotes: "",
          ipHash,
        })
        .returning({ id: inquiries.id });

      return { id: inquiry!.id, attachmentMediaId: mediaId };
    });

    createdId = saved.id;
    attachmentMediaId = saved.attachmentMediaId;
  } catch (err) {
    if (uploadedCv) {
      await deleteStorageObject({
        visibility: "private",
        storageKey: uploadedCv.storageKey,
      }).catch(() => undefined);
    }
    throw err;
  }

  // 6. Send PII-free Resend staff alert (never fails or rolls back saved inquiry)
  const notification = await sendInquiryAlertEmail({
    inquiryId: createdId,
    inquiryType: payload.inquiryType,
    env,
    sender: options.emailSender,
    timeoutMs: options.emailTimeoutMs,
  });

  return {
    id: createdId,
    inquiryType: payload.inquiryType,
    attachmentMediaId,
    notification,
  };
}
