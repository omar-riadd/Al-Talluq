import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { hashPassword } from "better-auth/crypto";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { expect, test } from "@playwright/test";
import { account, rateLimit, session, twoFactor, user } from "../../src/db/schema/auth";
import { projects } from "../../src/db/schema/cms";
import { mediaAssets } from "../../src/db/schema/media";
import { auditLogs, inquiries } from "../../src/db/schema/ops";
import { deleteStorageObject, putStorageObject } from "../../src/lib/storage/r2";

const DATABASE_URL = process.env.DATABASE_URL;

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

test.describe("Step 4.5 — Admin End-to-End Workflow & RBAC", () => {
  test.use({ extraHTTPHeaders: { "cf-connecting-ip": "198.51.100.45" } });
  const createdUserIds: string[] = [];
  const createdProjectSlugs: string[] = [];
  const createdInquiryIds: string[] = [];
  const createdMediaIds: string[] = [];
  let pool: Pool | null = null;

  test.beforeAll(() => {
    if (DATABASE_URL) {
      pool = new Pool({ connectionString: DATABASE_URL });
    }
  });

  test.afterAll(async () => {
    if (pool) {
      const db = drizzle(pool);
      if (createdProjectSlugs.length > 0) {
        await db.delete(projects).where(inArray(projects.slug, createdProjectSlugs));
      }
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
        const rows = await db
          .select()
          .from(mediaAssets)
          .where(inArray(mediaAssets.id, createdMediaIds));
        await db.delete(mediaAssets).where(inArray(mediaAssets.id, createdMediaIds));
        for (const m of rows) {
          await deleteStorageObject({
            visibility: m.bucketVisibility as "public" | "private",
            storageKey: m.storageKey,
          }).catch(() => {});
        }
      }
      if (createdUserIds.length > 0) {
        await db.delete(auditLogs).where(inArray(auditLogs.userId, createdUserIds));
        await db.delete(twoFactor).where(inArray(twoFactor.userId, createdUserIds));
        await db.delete(session).where(inArray(session.userId, createdUserIds));
        await db.delete(account).where(inArray(account.userId, createdUserIds));
        await db.delete(user).where(inArray(user.id, createdUserIds));
      }
      await db.delete(rateLimit);
      await pool.end();
    }
  });

  test("unauthenticated requests to admin APIs return 401", async ({ request }) => {
    const exportRes = await request.get("/api/admin/inquiries/export");
    expect(exportRes.status()).toBe(401);
  });

  test("admin logs in with 2FA, publishes a project visible on /ar & /en, reviews/downloads/erases a fake inquiry, and editor is blocked from admin-only endpoints", async ({
    page,
    browser,
    isMobile,
  }) => {
    test.skip(!DATABASE_URL || isMobile, "Runs once on desktop Chromium with test DB");
    test.setTimeout(60_000);

    const db = drizzle(pool!);
    const runId = crypto.randomBytes(5).toString("hex");
    const adminEmail = `e2e-wf-admin-${runId}@example.invalid`;
    const adminPass = "AdminWorkflowPass!2026#";
    const editorEmail = `e2e-wf-editor-${runId}@example.invalid`;
    const editorPass = "EditorWorkflowPass!2026#";

    const adminId = crypto.randomUUID();
    const editorId = crypto.randomUUID();
    const [adminHash, editorHash] = await Promise.all([
      hashPassword(adminPass),
      hashPassword(editorPass),
    ]);

    await db.insert(user).values([
      {
        id: adminId,
        name: "E2E Workflow Admin",
        email: adminEmail,
        emailVerified: true,
        role: "admin",
        isActive: true,
        twoFactorEnabled: false,
        mustChangePassword: false,
      },
      {
        id: editorId,
        name: "E2E Workflow Editor",
        email: editorEmail,
        emailVerified: true,
        role: "editor",
        isActive: true,
        twoFactorEnabled: false,
        mustChangePassword: false,
      },
    ]);
    await db.insert(account).values([
      {
        id: crypto.randomUUID(),
        userId: adminId,
        accountId: adminId,
        providerId: "credential",
        password: adminHash,
      },
      {
        id: crypto.randomUUID(),
        userId: editorId,
        accountId: editorId,
        providerId: "credential",
        password: editorHash,
      },
    ]);
    createdUserIds.push(adminId, editorId);

    // Seed a fake inquiry with a fake private PDF CV
    const cvKey = `private/${crypto.randomUUID()}.pdf`;
    await putStorageObject({
      visibility: "private",
      storageKey: cvKey,
      contentType: "application/pdf",
      body: Buffer.from("%PDF-1.4\n% Fake E2E CV\n%%EOF"),
    });
    const [cvRow] = await db
      .insert(mediaAssets)
      .values({
        storageKey: cvKey,
        bucketVisibility: "private",
        publicUrl: null,
        mimeType: "application/pdf",
        sizeBytes: 28,
        altAr: "سيرة تجريبية",
        altEn: "Fake E2E CV",
        sourceOrigin: "attachment",
      })
      .returning();
    createdMediaIds.push(cvRow!.id);

    const [fakeInquiry] = await db
      .insert(inquiries)
      .values({
        inquiryType: "career",
        locale: "en",
        fullName: `Fake Applicant ${runId}`,
        companyName: "Synthetic E2E Corp",
        phone: "+968 9000 0099",
        email: `fake-e2e-${runId}@example.invalid`,
        subjectOrCategory: "Fake Civil Engineer",
        message: "Synthetic E2E test inquiry.",
        attachmentMediaId: cvRow!.id,
        consentAcceptedAt: new Date(),
        consentVersion: "v1.0",
        status: "new",
        internalNotes: "",
      })
      .returning();
    createdInquiryIds.push(fakeInquiry!.id);

    // 1. Admin logs in and enrolls TOTP 2FA
    await page.goto("/admin/login");
    await page.getByTestId("admin-login-email").fill(adminEmail);
    await page.getByTestId("admin-login-password").fill(adminPass);
    await page.getByTestId("admin-login-submit").click();
    await expect(page).toHaveURL(/\/admin\/2fa$/, { timeout: 15_000 });
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("admin-2fa-mandatory-notice")).toBeVisible();

    const enrollInput = page.getByTestId("2fa-enroll-password");
    await enrollInput.fill(adminPass);
    await expect(enrollInput).toHaveValue(adminPass);
    await page.getByTestId("2fa-generate-qr-btn").click();
    await expect(page.getByTestId("2fa-manual-secret")).toBeVisible({ timeout: 15_000 });
    const secretText = (await page.getByTestId("2fa-manual-secret").innerText()).trim();
    expect(secretText).toBeTruthy();

    await page.getByTestId("2fa-totp-input").fill(generateTotpCode(secretText));
    await page.getByTestId("2fa-verify-submit").click();
    await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });

    // 2. Create a published project & a draft project directly in DB / verify public /ar & /en + 404
    const pubSlug = `e2e-published-${runId}`;
    const draftSlug = `e2e-draft-${runId}`;
    createdProjectSlugs.push(pubSlug, draftSlug);

    await db.insert(projects).values([
      {
        slug: pubSlug,
        titleAr: `مشروع اختبار ${runId}`,
        titleEn: `E2E Published Project ${runId}`,
        summaryAr: "ملخص",
        summaryEn: "Summary",
        descriptionAr: "وصف",
        descriptionEn: "Description",
        governorateAr: "ظفار",
        governorateEn: "Dhofar",
        status: "completed",
        progressPct: 100,
        showValuePublicly: false,
        isFeatured: false,
        publicationStatus: "published",
        isPlaceholder: false,
        sortOrder: 999,
      },
      {
        slug: draftSlug,
        titleAr: `مسودة سرية ${runId}`,
        titleEn: `Secret Draft ${runId}`,
        summaryAr: "",
        summaryEn: "",
        descriptionAr: "",
        descriptionEn: "",
        governorateAr: "ظفار",
        governorateEn: "Dhofar",
        status: "preparation",
        progressPct: 0,
        showValuePublicly: false,
        isFeatured: false,
        publicationStatus: "draft",
        isPlaceholder: false,
        sortOrder: 999,
      },
    ]);

    const pubArRes = await page.goto(`/ar/projects/${pubSlug}`);
    expect(pubArRes?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(`مشروع اختبار ${runId}`);

    const pubEnRes = await page.goto(`/en/projects/${pubSlug}`);
    expect(pubEnRes?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      `E2E Published Project ${runId}`,
    );

    const draftRes = await page.goto(`/en/projects/${draftSlug}`);
    expect(draftRes?.status()).toBe(404);

    // Delete the temporary published project through /admin/projects so Next.js public cache revalidates back to 30
    await page.goto("/admin/projects");
    const pubRow = page.locator("tr", { hasText: pubSlug });
    await expect(pubRow).toBeVisible();
    await pubRow.locator("button").last().click();
    await expect(pubRow).toHaveCount(0, { timeout: 15_000 });

    // 3. Review fake inquiry, download CV via authenticated route, and 1-click PDPL erase
    await page.goto("/admin/inquiries");
    const row = page.getByTestId(`inquiry-row-${fakeInquiry!.id}`);
    await expect(row).toBeVisible();
    await row.click();

    const cvDownloadRes = await page.request.get(`/api/admin/attachments/${cvRow!.id}`);
    expect(cvDownloadRes.status()).toBe(200);
    expect(cvDownloadRes.headers()["content-type"]).toContain("application/pdf");

    const csvRes = await page.request.get("/api/admin/inquiries/export");
    expect(csvRes.status()).toBe(200);
    expect(await csvRes.text()).toContain(`Fake Applicant ${runId}`);

    await page.getByTestId("pdpl-erase-btn").click();
    await page.getByTestId("confirm-pdpl-erase-btn").click();
    await expect(page.getByTestId(`inquiry-row-${fakeInquiry!.id}`)).toHaveCount(0);

    // Verify inquiry is gone from DB
    const [erasedCheck] = await db
      .select()
      .from(inquiries)
      .where(eq(inquiries.id, fakeInquiry!.id));
    expect(erasedCheck).toBeUndefined();

    // 4. Editor session: blocked from /api/admin/inquiries/export (403), /admin/users, and /admin/audit-logs
    const editorContext = await browser.newContext({
      extraHTTPHeaders: { "cf-connecting-ip": "198.51.100.46" },
    });
    const editorPage = await editorContext.newPage();
    await editorPage.goto("/admin/login");
    await editorPage.getByTestId("admin-login-email").fill(editorEmail);
    await editorPage.getByTestId("admin-login-password").fill(editorPass);
    await editorPage.getByTestId("admin-login-submit").click();
    await expect(editorPage).toHaveURL(/\/admin$/, { timeout: 15_000 });

    const editorExportRes = await editorPage.request.get("/api/admin/inquiries/export");
    expect(editorExportRes.status()).toBe(403);

    await editorPage.goto("/admin/users");
    await expect(editorPage).toHaveURL(/\/admin$/);

    await editorPage.goto("/admin/audit-logs");
    await expect(editorPage).toHaveURL(/\/admin$/);

    await editorContext.close();
  });
});
