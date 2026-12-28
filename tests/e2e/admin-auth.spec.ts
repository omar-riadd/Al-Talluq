import crypto from "node:crypto";
import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { hashPassword } from "better-auth/crypto";
import { expect, test } from "@playwright/test";
import { account, rateLimit, session, twoFactor, user } from "../../src/db/schema/auth";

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

test.describe("Step 4.1 — Admin Auth, Mandatory TOTP 2FA & Dashboard", () => {
  const createdUserIds: string[] = [];
  let pool: Pool | null = null;

  test.beforeAll(() => {
    if (DATABASE_URL) {
      pool = new Pool({ connectionString: DATABASE_URL });
    }
  });

  test.afterAll(async () => {
    if (pool && createdUserIds.length > 0) {
      const db = drizzle(pool);
      await db.delete(twoFactor).where(inArray(twoFactor.userId, createdUserIds));
      await db.delete(session).where(inArray(session.userId, createdUserIds));
      await db.delete(account).where(inArray(account.userId, createdUserIds));
      await db.delete(user).where(inArray(user.id, createdUserIds));
      await db.delete(rateLimit);
    }
    if (pool) {
      await pool.end();
    }
  });

  test("redirects unauthenticated /admin visitors to /admin/login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByTestId("admin-login-email")).toBeVisible();
    await expect(page.getByTestId("admin-login-password")).toBeVisible();
  });

  test("enforces mandatory TOTP 2FA for admin, unlocks Dashboard with accurate Placeholders Remaining, and logs out", async ({
    page,
    isMobile,
  }) => {
    test.skip(!DATABASE_URL || isMobile, "Runs once on desktop Chromium with test DB");

    const db = drizzle(pool!);
    const runId = crypto.randomBytes(5).toString("hex");
    const email = `e2e-admin-${runId}@test.local`;
    const password = "AdminE2EPassword!2026#";
    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);

    await db.insert(user).values({
      id: userId,
      name: "E2E Admin",
      email,
      emailVerified: true,
      role: "admin",
      isActive: true,
      twoFactorEnabled: false,
    });
    await db.insert(account).values({
      id: crypto.randomUUID(),
      userId,
      accountId: userId,
      providerId: "credential",
      password: passwordHash,
    });
    createdUserIds.push(userId);

    // 1. Sign in as admin without 2FA -> redirected to /admin/2fa
    await page.goto("/admin/login");
    await page.getByTestId("admin-login-email").fill(email);
    await page.getByTestId("admin-login-password").fill(password);
    await page.getByTestId("admin-login-submit").click();

    await expect(page).toHaveURL(/\/admin\/2fa$/, { timeout: 15_000 });
    await expect(page.getByTestId("admin-2fa-mandatory-notice")).toBeVisible();

    // 2. Trying to bypass directly to /admin still redirects to /admin/2fa
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/2fa$/, { timeout: 15_000 });

    // 3. Complete TOTP QR enrollment
    await page.getByTestId("2fa-enroll-password").fill(password);
    await page.getByTestId("2fa-generate-qr-btn").click();

    await expect(page.getByTestId("2fa-qr-image")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("2fa-backup-codes-box")).toBeVisible();

    const secret = (await page.getByTestId("2fa-manual-secret").innerText()).trim();
    const totpCode = generateTotpCode(secret);

    await page.getByTestId("2fa-totp-input").fill(totpCode);
    await page.getByTestId("2fa-verify-submit").click();

    // 4. Unlocked! Lands on /admin Dashboard
    await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });
    await expect(page.getByTestId("admin-dashboard")).toBeVisible();
    await expect(page.getByTestId("admin-security-overview")).toBeVisible();

    // Placeholders Remaining lists unconfirmed fields (whatsapp) and excludes confirmed (founded_year, email)
    const placeholderBadges = page.getByTestId("placeholder-settings-fields");
    await expect(placeholderBadges).toContainText("whatsapp");
    await expect(placeholderBadges).not.toContainText("founded_year");
    await expect(placeholderBadges).not.toContainText("email");

    // 5. Internal AR/EN toggle switches direction without prefixing /admin
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await page.getByTestId("admin-locale-toggle").click();
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page).toHaveURL(/\/admin$/);

    // 6. Sign out -> /admin redirects back to /admin/login
    await page.getByTestId("admin-logout-btn").click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });
});
