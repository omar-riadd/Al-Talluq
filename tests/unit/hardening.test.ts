import { DrizzleQueryError } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getPgErrorCode, PG_UNIQUE_VIOLATION } from "@/lib/db/pg-error";
import { hashClientIp, toRateLimitSubject } from "@/lib/security/rate-limit";
import { createPresignedPdfPutUrl } from "@/lib/storage/r2";
import { projectInputSchema } from "@/lib/validation/admin-cms";
import {
  inquiryApiPayloadSchema,
  inquiryFormSchema,
  normalizeDigits,
} from "@/lib/validation/inquiry";

describe("rate limit subject", () => {
  it("treats a whole IPv6 /64 as one visitor", () => {
    const first = hashClientIp("2001:db8:1:2::1");
    expect(hashClientIp("2001:db8:1:2:ffff:ffff:ffff:ffff")).toBe(first);
    expect(hashClientIp("2001:0DB8:0001:0002:0:0:0:9")).toBe(first);
    expect(hashClientIp("2001:db8:1:3::1")).not.toBe(first);
  });

  it("keeps IPv4 visitors apart and unwraps IPv4-mapped IPv6", () => {
    expect(toRateLimitSubject("198.51.100.7")).toBe("198.51.100.7");
    expect(toRateLimitSubject("::ffff:198.51.100.7")).toBe("198.51.100.7");
    expect(toRateLimitSubject("::1")).toBe("0:0:0:0::/64");
  });
});

describe("inquiry phone numbers", () => {
  it("accepts Arabic and Persian keyboard digits and stores 0-9", () => {
    expect(normalizeDigits("+٩٦٨ ۹۲۲۴ 4228")).toBe("+968 9224 4228");
    const base = {
      inquiryType: "quote" as const,
      fullName: "زائر تجريبي",
      phone: "٩٦٨٩٢٢٤٤٢٢٨",
      message: "رسالة تجريبية طويلة بما يكفي",
      consentAccepted: true as const,
    };
    expect(inquiryApiPayloadSchema.parse(base).phone).toBe("96892244228");
    expect(inquiryFormSchema.parse(base).phone).toBe("96892244228");
    expect(inquiryApiPayloadSchema.safeParse({ ...base, phone: "abc" }).success).toBe(false);
  });
});

describe("database error codes", () => {
  it("finds the PostgreSQL code behind Drizzle's wrapper", () => {
    const cause = Object.assign(new Error("duplicate key"), { code: "23505" });
    expect(getPgErrorCode(new DrizzleQueryError("insert", [], cause))).toBe(PG_UNIQUE_VIOLATION);
    expect(getPgErrorCode(cause)).toBe(PG_UNIQUE_VIOLATION);
    expect(getPgErrorCode(new Error("other"))).toBeNull();
    expect(getPgErrorCode(null)).toBeNull();
  });
});

describe("project dates", () => {
  it("rejects dates that do not exist", () => {
    const base = { slug: "date-check", startDate: "2026-02-28" };
    expect(projectInputSchema.safeParse(base).success).toBe(true);
    for (const startDate of ["2026-02-31", "2026-13-01", "28-02-2026"]) {
      expect(projectInputSchema.safeParse({ ...base, startDate }).success).toBe(false);
    }
  });
});

describe("presigned PDF uploads", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("does not sign the checksum of an empty body into the URL", async () => {
    vi.stubEnv("R2_ACCOUNT_ID", "0123456789abcdef0123456789abcdef");
    for (const name of ["R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"]) vi.stubEnv(name, "unit");
    vi.stubEnv("R2_PUBLIC_BUCKET", "unit-public");
    vi.stubEnv("R2_PRIVATE_BUCKET", "unit-private");
    vi.stubEnv("R2_PUBLIC_BASE_URL", "https://media.example.com");

    const { uploadUrl, mode } = await createPresignedPdfPutUrl({
      storageKey: "private/unit-check.pdf",
      contentLength: 1234,
    });
    expect(mode).toBe("r2");
    expect(uploadUrl).toContain(".eu.r2.cloudflarestorage.com");
    expect(uploadUrl.toLowerCase()).not.toContain("checksum");
  });
});
