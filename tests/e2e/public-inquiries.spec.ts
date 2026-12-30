import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "better-auth/crypto";
import { eq, inArray, like } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { expect, test } from "@playwright/test";
import { account, rateLimit, session, twoFactor, user } from "../../src/db/schema/auth";
import { mediaAssets } from "../../src/db/schema/media";
import { auditLogs, inquiries, rateLimits } from "../../src/db/schema/ops";
import { deleteStorageObject } from "../../src/lib/storage/r2";

const DATABASE_URL = process.env.DATABASE_URL;
const SYNTHETIC_PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");

function base32Decode(encoded: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = encoded.toUpperCase().replace(/=+$/g, "").replace(/\s+/g, "");
  let bits = "";
  for (const ch of cleaned) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) throw new Error(`Invalid base32 char: ${ch}`);
    bits += idx.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(Number.parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

function generateTotpCode(secretBase32: string, timestampMs = Date.now()): string {
  const counter = Math.floor(timestampMs / 1000 / 30);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const key = base32Decode(secretBase32);
  const hmac = crypto.createHmac("sha1", key).update(counterBuf).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const binary =
    (((hmac[offset] ?? 0) & 0x7f) << 24) |
    (((hmac[offset + 1] ?? 0) & 0xff) << 16) |
    (((hmac[offset + 2] ?? 0) & 0xff) << 8) |
    ((hmac[offset + 3] ?? 0) & 0xff);

  return String(binary % 1_000_000).padStart(6, "0");
}

test.describe("Step 5.1 — Public Inquiry Form, Turnstile, Private CV & Admin Inbox E2E", () => {
  test.describe.configure({ mode: "serial" });

  const createdUserIds: string[] = [];
  const createdInquiryIds: string[] = [];
  const createdMediaIds: string[] = [];
  const createdStorageKeys: string[] = [];
  let pool: Pool | null = null;

  test.beforeAll(() => {
    if (DATABASE_URL) {
      pool = new Pool({ connectionString: DATABASE_URL });
    }
  });

  test.afterAll(async () => {
    if (pool) {
      const db = drizzle(pool);
      if (createdInquiryIds.length > 0) {
        await db.delete(inquiries).where(inArray(inquiries.id, createdInquiryIds));
        // The erasure under test writes a tombstone to local storage; do not leave it behind
        for (const id of createdInquiryIds) {
          await fs.rm(
            path.join(process.cwd(), `.local-storage/private/pdpl-erasures/inquiry-${id}.json`),
            { force: true },
          );
        }
      }
      if (createdMediaIds.length > 0) {
        await db.delete(mediaAssets).where(inArray(mediaAssets.id, createdMediaIds));
      }
      for (const key of createdStorageKeys) {
        await deleteStorageObject({ visibility: "private", storageKey: key }).catch(
          () => undefined,
        );
      }
      if (createdUserIds.length > 0) {
        await db.delete(auditLogs).where(inArray(auditLogs.userId, createdUserIds));
        await db.delete(twoFactor).where(inArray(twoFactor.userId, createdUserIds));
        await db.delete(session).where(inArray(session.userId, createdUserIds));
        await db.delete(account).where(inArray(account.userId, createdUserIds));
        await db.delete(user).where(inArray(user.id, createdUserIds));
      }
      await db.delete(rateLimits).where(like(rateLimits.key, "inquiry:%"));
      await db.delete(rateLimit);
      await pool.end();
    }
  });

  test("privacy page & contact consent accurately disclose all storage locations and services in AR and EN", async ({
    page,
  }) => {
    for (const locale of ["ar", "en"] as const) {
      await page.goto(`/${locale}/privacy`);
      const processors = page.getByTestId("privacy-processors-section");
      await expect(processors).toBeVisible();
      await expect(processors).toContainText("PostgreSQL");
      await expect(processors).toContainText("Cloudflare Proxy & Tunnel");
      await expect(processors).toContainText("Cloudflare R2");
      await expect(processors).toContainText("Cloudflare Turnstile");
      await expect(processors).toContainText("Resend");
      await expect(processors).not.toContainText("Vercel");
      await expect(processors).not.toContainText("Neon PostgreSQL");

      await page.goto(`/${locale}/contact`);
      const form = page.getByTestId("contact-inquiry-form");
      await expect(form).toContainText("PostgreSQL");
      await expect(form).toContainText("Cloudflare Proxy & Tunnel");
      await expect(form).toContainText("Cloudflare R2");
      await expect(form).toContainText("Cloudflare Turnstile");
      await expect(form).toContainText("Resend");
      await expect(form).not.toContainText("Vercel");
    }
  });

  test("validates missing PDPL consent and invalid CV type on /en/contact", async ({ page }) => {
    await page.goto("/en/contact");
    await expect(page.getByTestId("contact-inquiry-form")).toBeVisible();

    // Switch to Career tab
    await page.getByTestId("inquiry-tab-career").click();

    await page.locator("#inquiry-fullName").fill("Synthetic Validation User");
    await page.locator("#inquiry-email").fill("synthetic-val@example.invalid");
    await page
      .locator("#inquiry-message")
      .fill("Testing missing PDPL consent and non-PDF file validation.");

    // Attempt to upload non-PDF file
    await page.getByTestId("career-cv-input").setInputFiles({
      name: "not-a-pdf.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("plain text is not allowed"),
    });
    await expect(page.getByTestId("career-cv-error")).toBeVisible();

    // Submit without checking PDPL consent
    await page.getByTestId("inquiry-submit-btn").click();
    await expect(page.getByTestId("pdpl-consent-error")).toBeVisible();
  });

  test("submits Career inquiry with PDF CV via real Turnstile test widget, verifies in /admin/inquiries, downloads CV, and runs PDPL erasure", async ({
    page,
    isMobile,
  }) => {
    test.skip(
      !DATABASE_URL || isMobile,
      "Runs once on desktop Chromium with DATABASE_URL for DB/Admin verification.",
    );
    test.setTimeout(90_000);

    const db = drizzle(pool!);
    // Clear rate limits before submitting in E2E
    await db.delete(rateLimits).where(like(rateLimits.key, "inquiry:%"));
    await db.delete(rateLimit);

    const runId = crypto.randomBytes(4).toString("hex");
    const applicantName = `Synthetic E2E Applicant ${runId}`;

    // 1. Submit Career inquiry with synthetic PDF CV on /en/contact
    await page.goto("/en/contact");
    await expect(page.getByTestId("contact-inquiry-form")).toBeVisible();
    await page.getByTestId("inquiry-tab-career").click();

    await page.locator("#inquiry-fullName").fill(applicantName);
    await page.locator("#inquiry-phone").fill("+968 9123 4567");
    await page.locator("#inquiry-email").fill(`synthetic-${runId}@example.invalid`);
    await page.locator("#inquiry-subject").fill("Civil Site Engineer");
    await page
      .locator("#inquiry-message")
      .fill("Synthetic career application with PDF CV submitted in Step 5.1 Playwright E2E.");
    await page.getByTestId("career-cv-input").setInputFiles({
      name: `cv-${runId}.pdf`,
      mimeType: "application/pdf",
      buffer: SYNTHETIC_PDF,
    });
    await page.getByTestId("pdpl-consent-checkbox").check();

    // Wait for official Cloudflare Turnstile always-pass test widget to produce its hidden response token
    const turnstileInput = page.locator(
      '[data-testid="turnstile-widget"] input[name="cf-turnstile-response"]',
    );
    await expect(turnstileInput).toHaveValue(/.+/, { timeout: 25_000 });

    const [apiResponse] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith("/api/inquiries") && res.request().method() === "POST",
      ),
      page.getByTestId("inquiry-submit-btn").click(),
    ]);

    expect(apiResponse.status()).toBe(201);
    const apiBody = (await apiResponse.json()) as { ok: boolean; id: string };
    expect(apiBody.ok).toBe(true);
    expect(apiBody.id).toBeTruthy();
    createdInquiryIds.push(apiBody.id);

    await expect(page.getByTestId("inquiry-success-banner")).toBeVisible();

    // Verify private CV row in DB
    const [savedRow] = await db
      .select({
        id: inquiries.id,
        attachmentMediaId: inquiries.attachmentMediaId,
        consentVersion: inquiries.consentVersion,
      })
      .from(inquiries)
      .where(eq(inquiries.id, apiBody.id))
      .limit(1);
    expect(savedRow?.attachmentMediaId).toBeTruthy();
    expect(savedRow?.consentVersion).toBe("v1.1");
    createdMediaIds.push(savedRow!.attachmentMediaId!);

    const [assetRow] = await db
      .select({
        storageKey: mediaAssets.storageKey,
        bucketVisibility: mediaAssets.bucketVisibility,
        publicUrl: mediaAssets.publicUrl,
      })
      .from(mediaAssets)
      .where(eq(mediaAssets.id, savedRow!.attachmentMediaId!))
      .limit(1);
    expect(assetRow?.bucketVisibility).toBe("private");
    expect(assetRow?.publicUrl).toBeNull();
    if (assetRow?.storageKey) {
      createdStorageKeys.push(assetRow.storageKey);
    }

    // 2. Log in as admin with TOTP 2FA and verify inquiry + CV download + PDPL erasure in /admin/inquiries
    const adminId = crypto.randomUUID();
    const adminEmail = `e2e-inq-admin-${runId}@example.invalid`;
    const adminPassword = `AdminPass!${runId}99`;
    createdUserIds.push(adminId);

    await db.insert(user).values({
      id: adminId,
      name: `Synthetic Admin ${runId}`,
      email: adminEmail,
      emailVerified: true,
      role: "admin",
      isActive: true,
      twoFactorEnabled: false,
      mustChangePassword: false,
    });
    await db.insert(account).values({
      id: crypto.randomUUID(),
      userId: adminId,
      accountId: adminId,
      providerId: "credential",
      password: await hashPassword(adminPassword),
    });

    await page.goto("/admin/login");
    await page.getByTestId("admin-login-email").fill(adminEmail);
    await page.getByTestId("admin-login-password").fill(adminPassword);
    await page.getByTestId("admin-login-submit").click();
    await expect(page).toHaveURL(/\/admin\/2fa$/, { timeout: 15_000 });
    await page.waitForLoadState("networkidle");

    await page.getByTestId("2fa-enroll-password").fill(adminPassword);
    await page.getByTestId("2fa-generate-qr-btn").click();
    const secretEl = page.getByTestId("2fa-manual-secret");
    await expect(secretEl).toBeVisible({ timeout: 15_000 });
    const secret = (await secretEl.innerText()).trim();
    await page.getByTestId("2fa-totp-input").fill(generateTotpCode(secret));
    await page.getByTestId("2fa-verify-submit").click();
    await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });

    await page.goto("/admin/inquiries");
    const inquiryRow = page.getByTestId(`inquiry-row-${apiBody.id}`);
    await expect(inquiryRow).toBeVisible();
    await expect(inquiryRow).toContainText(applicantName);
    await inquiryRow.click();

    await expect(page.getByTestId("inquiry-download-cv-btn")).toBeVisible();

    // Download private CV via authenticated attachment route
    const cvRes = await page.request.get(`/api/admin/attachments/${savedRow!.attachmentMediaId}`);
    expect(cvRes.status()).toBe(200);
    expect(cvRes.headers()["content-disposition"]).toContain("attachment");
    expect((await cvRes.body()).subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // Erase inquiry via 1-click PDPL erasure
    await page.getByTestId("pdpl-erase-btn").click();
    await page.getByTestId("confirm-pdpl-erase-btn").click();
    await expect(page.getByTestId(`inquiry-row-${apiBody.id}`)).toHaveCount(0);
  });

  test("submits Arabic RTL Quote inquiry on /ar/contact successfully", async ({ page }) => {
    test.skip(!DATABASE_URL, "Requires DATABASE_URL.");
    test.setTimeout(60_000);

    const db = drizzle(pool!);
    await db.delete(rateLimits).where(like(rateLimits.key, "inquiry:%"));

    const runId = crypto.randomBytes(4).toString("hex");
    await page.goto("/ar/contact");
    await expect(page.getByTestId("contact-inquiry-form")).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

    await page.locator("#inquiry-fullName").fill(`عميل تجريبي ${runId}`);
    await page.locator("#inquiry-companyName").fill("شركة اختبار تجريبية");
    await page.locator("#inquiry-phone").fill("+968 9222 3344");
    await page.locator("#inquiry-subject").fill("طلب عرض سعر لأعمال إنشائية");
    await page
      .locator("#inquiry-message")
      .fill("تفاصيل طلب عرض سعر تجريبي باللغة العربية للتحقق من نموذج التواصل.");
    await page.getByTestId("pdpl-consent-checkbox").check();

    const turnstileInput = page.locator(
      '[data-testid="turnstile-widget"] input[name="cf-turnstile-response"]',
    );
    await expect(turnstileInput).toHaveValue(/.+/, { timeout: 25_000 });

    const [apiResponse] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith("/api/inquiries") && res.request().method() === "POST",
      ),
      page.getByTestId("inquiry-submit-btn").click(),
    ]);

    expect(apiResponse.status()).toBe(201);
    const apiBody = (await apiResponse.json()) as { ok: boolean; id: string };
    expect(apiBody.ok).toBe(true);
    createdInquiryIds.push(apiBody.id);

    await expect(page.getByTestId("inquiry-success-banner")).toBeVisible();
  });
});
