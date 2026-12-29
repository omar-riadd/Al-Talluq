import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/db";
import { projects } from "@/db/schema/cms";
import { runSeed } from "@/db/seed";
import {
  evaluateReleaseGateDatabase,
  evaluateReleaseGateEnv,
  evaluateRenderedHtmlForRelease,
} from "@/lib/release-gate";
import {
  CLOUDFLARE_TEST_SECRET_KEY_ALWAYS_PASS,
  CLOUDFLARE_TEST_SITE_KEY_ALWAYS_PASS,
} from "@/lib/security/turnstile";

function buildValidProductionEnv(): NodeJS.ProcessEnv {
  return {
    NODE_ENV: "production",
    SITE_URL: "https://al-talluq.com",
    R2_ACCOUNT_ID: "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4",
    R2_ACCESS_KEY_ID: "9f8e7d6c5b4a32109f8e7d6c5b4a3210",
    R2_SECRET_ACCESS_KEY: "s3cr3t-r2-production-key-value-998877665544332211",
    R2_PUBLIC_BUCKET: "altalluq-public-eu",
    R2_PUBLIC_BASE_URL: "https://media.al-talluq.com",
    R2_PRIVATE_BUCKET: "altalluq-private-eu",
    RESEND_API_KEY: "re_LiveProductionKeyValue0123456789ABCDEF",
    RESEND_FROM_EMAIL: "Al-Ta'lluq Website <no-reply@al-talluq.com>",
    INQUIRY_NOTIFY_EMAIL: "altalluqgoldentraed@gmail.com",
    TURNSTILE_SITE_KEY: "0x4AAAAAAAProdSiteKey0123456789",
    TURNSTILE_SECRET_KEY: "0x4AAAAAAAProdSecretKey0123456789ABCDEF",
    BETTER_AUTH_SECRET: "9876543210abcdef9876543210abcdef9876543210abcdef",
    IP_HASH_SALT: "abcdef0123456789abcdef0123456789",
  };
}

describe("Step 5.3 — Pre-Launch Release Gate (Env, Read-Only DB, Published Test Records & HTML)", () => {
  beforeAll(async () => {
    await runSeed(process.env.DATABASE_URL!);
  });

  afterAll(async () => {
    await db
      .delete(projects)
      .where(eq(projects.slug, "e2e-release-gate-probe-project"))
      .catch(() => {});
  });

  it("passes cleanly for a valid production environment configuration", () => {
    const violations = evaluateReleaseGateEnv(buildValidProductionEnv());
    expect(violations).toEqual([]);
  });

  it("fails closed if CI is set on the production host (CI=true disables fail-closed rate limiting)", () => {
    for (const ciValue of ["true", "1", "false"]) {
      const violations = evaluateReleaseGateEnv({
        ...buildValidProductionEnv(),
        CI: ciValue,
      });
      const codes = new Set(violations.map((v) => v.code));
      expect(codes.has("CI_ENV_SET_IN_PRODUCTION")).toBe(true);
    }
  });

  it("fails on missing R2, Resend, Turnstile, Site URL, and security secrets", () => {
    const violations = evaluateReleaseGateEnv({ NODE_ENV: "production" });
    const codes = new Set(violations.map((v) => v.code));

    expect(codes.has("SITE_URL_MISSING")).toBe(true);
    expect(codes.has("R2_ACCOUNT_ID_MISSING")).toBe(true);
    expect(codes.has("R2_ACCESS_KEY_ID_MISSING")).toBe(true);
    expect(codes.has("R2_SECRET_ACCESS_KEY_MISSING")).toBe(true);
    expect(codes.has("R2_PUBLIC_BUCKET_MISSING")).toBe(true);
    expect(codes.has("R2_PUBLIC_BASE_URL_MISSING")).toBe(true);
    expect(codes.has("R2_PRIVATE_BUCKET_MISSING")).toBe(true);
    expect(codes.has("RESEND_API_KEY_MISSING")).toBe(true);
    expect(codes.has("RESEND_FROM_EMAIL_MISSING")).toBe(true);
    expect(codes.has("INQUIRY_NOTIFY_EMAIL_MISSING")).toBe(true);
    expect(codes.has("TURNSTILE_SITE_KEY_MISSING")).toBe(true);
    expect(codes.has("TURNSTILE_SECRET_KEY_MISSING")).toBe(true);
    expect(codes.has("BETTER_AUTH_SECRET_MISSING")).toBe(true);
    expect(codes.has("IP_HASH_SALT_MISSING")).toBe(true);
  });

  it("fails on test-mode R2, Resend, Turnstile, Site URL, and noindex without leaking any env/secret values", () => {
    const secretMarkerR2 = "test-r2-secret-SHOULD-NEVER-APPEAR-IN-OUTPUT";
    const secretMarkerResend = "re_test_SHOULD_NEVER-APPEAR-IN-OUTPUT";
    const secretMarkerAuth = "ci-only-secret-SHOULD-NEVER-APPEAR-IN-OUTPUT";
    const secretMarkerSalt = "dev-only-salt-SHOULD-NEVER-APPEAR-IN-OUTPUT";

    const testModeEnv: NodeJS.ProcessEnv = {
      NODE_ENV: "production",
      APP_ENV: "staging",
      SITE_URL: "http://127.0.0.1:3000",
      R2_ACCOUNT_ID: "dummy-account-id",
      R2_ACCESS_KEY_ID: "test-access-key",
      R2_SECRET_ACCESS_KEY: secretMarkerR2,
      R2_PUBLIC_BUCKET: "same-bucket",
      R2_PUBLIC_BASE_URL: "http://localhost:9000",
      R2_PRIVATE_BUCKET: "same-bucket",
      RESEND_API_KEY: secretMarkerResend,
      RESEND_FROM_EMAIL: "onboarding@resend.dev",
      INQUIRY_NOTIFY_EMAIL: "alerts@example.com",
      TURNSTILE_SITE_KEY: CLOUDFLARE_TEST_SITE_KEY_ALWAYS_PASS,
      TURNSTILE_SECRET_KEY: CLOUDFLARE_TEST_SECRET_KEY_ALWAYS_PASS,
      BETTER_AUTH_SECRET: secretMarkerAuth,
      IP_HASH_SALT: secretMarkerSalt,
    };

    const violations = evaluateReleaseGateEnv(testModeEnv);
    const codes = new Set(violations.map((v) => v.code));

    expect(codes.has("SITE_URL_NOT_HTTPS")).toBe(true);
    expect(codes.has("SITE_URL_TEST_HOST")).toBe(true);
    expect(codes.has("INDEXING_DISABLED")).toBe(true);
    expect(codes.has("R2_ACCOUNT_ID_TEST_VALUE")).toBe(true);
    expect(codes.has("R2_SECRET_ACCESS_KEY_TEST_VALUE")).toBe(true);
    expect(codes.has("R2_PUBLIC_BASE_URL_NOT_HTTPS")).toBe(true);
    expect(codes.has("R2_PUBLIC_BASE_URL_TEST_HOST")).toBe(true);
    expect(codes.has("R2_BUCKETS_IDENTICAL")).toBe(true);
    expect(codes.has("RESEND_API_KEY_TEST_OR_INVALID")).toBe(true);
    expect(codes.has("RESEND_FROM_EMAIL_INVALID")).toBe(true);
    expect(codes.has("INQUIRY_NOTIFY_EMAIL_INVALID")).toBe(true);
    expect(codes.has("TURNSTILE_SITE_KEY_TEST_MODE")).toBe(true);
    expect(codes.has("TURNSTILE_SECRET_KEY_TEST_MODE")).toBe(true);
    expect(codes.has("BETTER_AUTH_SECRET_WEAK_OR_TEST")).toBe(true);
    expect(codes.has("IP_HASH_SALT_WEAK_OR_TEST")).toBe(true);

    // Strictly verify ZERO secret or raw env values leaked into violation messages
    const combinedOutput = violations.map((v) => `${v.code} ${v.message}`).join("\n");
    expect(combinedOutput).not.toContain(secretMarkerR2);
    expect(combinedOutput).not.toContain(secretMarkerResend);
    expect(combinedOutput).not.toContain(secretMarkerAuth);
    expect(combinedOutput).not.toContain(secretMarkerSalt);
    expect(combinedOutput).not.toContain(CLOUDFLARE_TEST_SECRET_KEY_ALWAYS_PASS);
    expect(combinedOutput).not.toContain(CLOUDFLARE_TEST_SITE_KEY_ALWAYS_PASS);
    expect(combinedOutput).not.toContain("onboarding@resend.dev");
    expect(combinedOutput).not.toContain("alerts@example.com");
    expect(combinedOutput).not.toContain("127.0.0.1:3000");
  });

  it("clearly fails (never skips) when DATABASE_URL is missing or database is unreachable, without leaking credentials", async () => {
    const missingViolations = await evaluateReleaseGateDatabase("");
    expect(missingViolations).toHaveLength(1);
    expect(missingViolations[0]?.code).toBe("DATABASE_URL_MISSING");

    const secretPassword = "SuperSecretDbPasswordShouldNotLeak123!";
    const unreachableDsn = `postgresql://release_user:${secretPassword}@127.0.0.1:1/nonexistent_db`;
    const unreachableViolations = await evaluateReleaseGateDatabase(unreachableDsn, {
      connectionTimeoutMillis: 1_500,
    });

    expect(unreachableViolations.length).toBeGreaterThan(0);
    expect(unreachableViolations[0]?.code).toBe("DATABASE_UNREACHABLE");
    const serialized = unreachableViolations.map((v) => v.message).join("\n");
    expect(serialized).not.toContain(secretPassword);
    expect(serialized).not.toContain("release_user");
  });

  it("detects site_settings placeholders, published placeholder rows, and published test records via read-only DB query", async () => {
    const testSlug = "e2e-release-gate-probe-project";

    await db.insert(projects).values({
      slug: testSlug,
      titleAr: "مشروع اختبار بوابة الإطلاق",
      titleEn: "E2E Published Release Gate Probe",
      summaryAr: "ملخص",
      summaryEn: "Summary",
      governorateAr: "ظفار",
      governorateEn: "Dhofar",
      status: "completed",
      progressPct: 100,
      publicationStatus: "published",
      isPlaceholder: false,
    });

    try {
      const violations = await evaluateReleaseGateDatabase(process.env.DATABASE_URL);
      const codes = new Set(violations.map((v) => v.code));

      // Seeded DB currently has M5 placeholders in site_settings & content
      expect(codes.has("SITE_SETTINGS_PLACEHOLDERS")).toBe(true);

      // Must specifically catch the published test record even though is_placeholder = false
      const slugHit = violations.find(
        (v) => v.code === "PUBLISHED_TEST_RECORD_SLUG" && v.message.includes(testSlug),
      );
      expect(slugHit).toBeDefined();

      const textHit = violations.find(
        (v) => v.code === "PUBLISHED_TEST_OR_PLACEHOLDER_TEXT" && v.message.includes(testSlug),
      );
      expect(textHit).toBeDefined();
    } finally {
      await db.delete(projects).where(eq(projects.slug, testSlug));
    }
  });

  it("detects [PLACEHOLDER], forbidden legacy strings, local media URLs, and noindex in rendered HTML", () => {
    const badViolations = evaluateRenderedHtmlForRelease({
      routePath: "/en",
      html: '<html><head><meta name="robots" content="noindex, nofollow"></head><body><img src="/api/media/local/public/a.webp">[PLACEHOLDER] Golden Excellence</body></html>',
      bodyText: "[PLACEHOLDER] Golden Excellence",
      robotsHeader: "noindex, nofollow",
    });
    const badCodes = new Set(badViolations.map((v) => v.code));
    expect(badCodes.has("RENDERED_FORBIDDEN_MARKER")).toBe(true);
    expect(badCodes.has("RENDERED_LOCAL_MEDIA_URL")).toBe(true);
    expect(badCodes.has("RENDERED_NOINDEX")).toBe(true);

    const cleanViolations = evaluateRenderedHtmlForRelease({
      routePath: "/en",
      html: '<html><head><meta name="robots" content="index, follow"></head><body><h1>Al-Ta\'lluq Golden Trading &amp; Contracting Est.</h1></body></html>',
      bodyText: "Al-Ta'lluq Golden Trading & Contracting Est.",
      robotsHeader: null,
    });
    expect(cleanViolations).toEqual([]);
  });
});
