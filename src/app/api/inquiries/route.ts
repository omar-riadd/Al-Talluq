import { NextResponse } from "next/server";
import {
  InquiryValidationError,
  submitPublicInquiry,
  type RawInquirySubmission,
} from "@/lib/inquiries/submit";
import { PayloadTooLargeError, readBoundedRequestBuffer } from "@/lib/security/body-limit";
import { assertSameOrigin, CsrfOriginError } from "@/lib/security/origin";
import { RateLimitConfigError, RateLimitExceededError } from "@/lib/security/rate-limit";
import { TurnstileConfigError, TurnstileVerificationError } from "@/lib/security/turnstile";
import { MediaValidationError } from "@/lib/storage/media-processor";
import { StorageConfigError } from "@/lib/storage/r2";
import { MAX_CV_SIZE_BYTES } from "@/lib/validation/inquiry";

/** Hard byte caps enforced incrementally while reading the request stream. */
export const MAX_INQUIRY_JSON_BYTES = 64 * 1024; // 64 KB
export const MAX_INQUIRY_MULTIPART_BYTES = MAX_CV_SIZE_BYTES + 256 * 1024; // 4.25 MB total cap
const MAX_MULTIPART_ENTRIES = 25;

const ALLOWED_MULTIPART_FIELDS = new Set<string>([
  "inquiryType",
  "locale",
  "fullName",
  "companyName",
  "phone",
  "email",
  "serviceId",
  "subjectOrCategory",
  "message",
  "consentAccepted",
  "turnstileToken",
  "cv",
]);

function parseBooleanField(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "on";
  }
  return false;
}

async function parseMultipartRequest(
  request: Request,
  contentType: string,
): Promise<RawInquirySubmission> {
  const boundedBuffer = await readBoundedRequestBuffer(request, MAX_INQUIRY_MULTIPART_BYTES);
  const boundedResponse = new Response(new Uint8Array(boundedBuffer), {
    headers: { "content-type": contentType },
  });

  let formData: FormData;
  try {
    formData = await boundedResponse.formData();
  } catch {
    throw new InquiryValidationError("INVALID_MULTIPART", "Invalid multipart form payload.");
  }

  let entryCount = 0;
  let cvEntry: File | null = null;

  for (const [key, value] of formData.entries()) {
    entryCount += 1;
    if (entryCount > MAX_MULTIPART_ENTRIES) {
      throw new InquiryValidationError("TOO_MANY_FIELDS", "Too many form fields submitted.");
    }
    if (!ALLOWED_MULTIPART_FIELDS.has(key)) {
      throw new InquiryValidationError("UNKNOWN_FIELD", `Unexpected form field "${key}".`);
    }
    if (value instanceof File) {
      if (key !== "cv") {
        throw new InquiryValidationError(
          "UNEXPECTED_FILE_FIELD",
          `File uploads are only allowed in the "cv" field.`,
        );
      }
      if (cvEntry !== null) {
        throw new InquiryValidationError("MULTIPLE_FILES", "Only one CV file may be attached.");
      }
      if (value.size > 0 || value.name.trim().length > 0) {
        cvEntry = value;
      }
    }
  }

  const getText = (field: string): string | undefined => {
    const val = formData.get(field);
    if (typeof val !== "string") return undefined;
    return val;
  };

  let cvFile: { buffer: Buffer; originalName?: string } | null = null;
  if (cvEntry) {
    if (cvEntry.size > MAX_CV_SIZE_BYTES) {
      throw new MediaValidationError(
        "FILE_TOO_LARGE",
        `PDF exceeds maximum allowed size of ${MAX_CV_SIZE_BYTES} bytes.`,
      );
    }
    const buffer = Buffer.from(await cvEntry.arrayBuffer());
    cvFile = {
      buffer,
      originalName: cvEntry.name,
    };
  }

  return {
    inquiryType: getText("inquiryType"),
    locale: getText("locale") ?? "ar",
    fullName: getText("fullName"),
    companyName: getText("companyName"),
    phone: getText("phone"),
    email: getText("email"),
    serviceId: getText("serviceId"),
    subjectOrCategory: getText("subjectOrCategory"),
    message: getText("message"),
    consentAccepted: parseBooleanField(getText("consentAccepted")),
    turnstileToken: getText("turnstileToken") ?? "",
    cvFile,
  };
}

async function parseJsonRequest(request: Request): Promise<RawInquirySubmission> {
  const boundedBuffer = await readBoundedRequestBuffer(request, MAX_INQUIRY_JSON_BYTES);

  let parsed: unknown;
  try {
    parsed = JSON.parse(boundedBuffer.toString("utf8"));
  } catch {
    throw new InquiryValidationError("INVALID_JSON", "Invalid JSON request body.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new InquiryValidationError("INVALID_JSON", "Request body must be a JSON object.");
  }

  const record = parsed as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!ALLOWED_MULTIPART_FIELDS.has(key) || key === "cv") {
      throw new InquiryValidationError("UNKNOWN_FIELD", `Unexpected field "${key}".`);
    }
  }

  return {
    inquiryType: record.inquiryType,
    locale: record.locale ?? "ar",
    fullName: record.fullName,
    companyName: record.companyName,
    phone: record.phone,
    email: record.email,
    serviceId: record.serviceId,
    subjectOrCategory: record.subjectOrCategory,
    message: record.message,
    consentAccepted: record.consentAccepted === true,
    turnstileToken: typeof record.turnstileToken === "string" ? record.turnstileToken : "",
    cvFile: null,
  };
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
    let rawSubmission: RawInquirySubmission;

    if (contentType.includes("multipart/form-data")) {
      rawSubmission = await parseMultipartRequest(
        request,
        request.headers.get("content-type") ?? "",
      );
    } else if (contentType.includes("application/json")) {
      rawSubmission = await parseJsonRequest(request);
    } else {
      return NextResponse.json(
        {
          error: "Unsupported Content-Type. Use multipart/form-data or application/json.",
          code: "UNSUPPORTED_CONTENT_TYPE",
        },
        { status: 415 },
      );
    }

    const result = await submitPublicInquiry(rawSubmission, {
      headers: request.headers,
    });

    return NextResponse.json(
      {
        ok: true,
        id: result.id,
        inquiryType: result.inquiryType,
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof CsrfOriginError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    if (err instanceof PayloadTooLargeError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 413 });
    }
    if (err instanceof TurnstileConfigError) {
      return NextResponse.json(
        { error: "Security verification is temporarily unavailable.", code: err.code },
        { status: 503 },
      );
    }
    if (err instanceof TurnstileVerificationError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    if (err instanceof RateLimitExceededError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        {
          status: 429,
          headers: {
            "Retry-After": String(err.retryAfterSeconds),
          },
        },
      );
    }
    if (err instanceof InquiryValidationError) {
      return NextResponse.json(
        { error: err.message, code: err.code, fieldErrors: err.fieldErrors },
        { status: 400 },
      );
    }
    if (err instanceof MediaValidationError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    if (err instanceof RateLimitConfigError) {
      return NextResponse.json(
        { error: "Service configuration error.", code: err.code },
        { status: err.status },
      );
    }
    if (err instanceof StorageConfigError) {
      return NextResponse.json(
        { error: "Service configuration error.", code: err.code },
        { status: 500 },
      );
    }
    return NextResponse.json(
      { error: "Failed to submit inquiry.", code: "INQUIRY_SUBMIT_ERROR" },
      { status: 500 },
    );
  }
}
